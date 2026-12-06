import { describe, it, expect, vi } from 'vitest'
import {
  SYSTEMS,
  digits,
  firstPick,
  formatUnit,
  formatUnitsCookie,
  initialUnits,
  kmTo,
  parseUnitsCookie,
  roundUnit,
  toPressure,
  toTide,
  toWind,
  unitsOf
} from '@/utils/units'

describe('firstPick', () => {
  it.each(['BD', 'IN'])('%s → metric', (c) => {
    expect(firstPick(c)).toEqual({ system: 'metric', custom: null })
  })
  it.each(['US', 'PR', 'LR'])('%s → us', (c) => {
    expect(firstPick(c)).toEqual({ system: 'us', custom: null })
  })
  it('GB → uk', () => {
    expect(firstPick('GB')).toEqual({ system: 'uk', custom: null })
  })
  it('CA → custom with kPa', () => {
    expect(firstPick('CA')).toEqual({
      system: 'custom',
      custom: { ...SYSTEMS.metric, pressure: 'kpa' }
    })
  })
  it.each(['NO', 'JP'])('%s → custom with m/s', (c) => {
    expect(firstPick(c)).toEqual({ system: 'custom', custom: { ...SYSTEMS.metric, wind: 'ms' } })
  })
  it('RU → custom with m/s and mmHg', () => {
    expect(firstPick('RU').custom).toEqual({ ...SYSTEMS.metric, wind: 'ms', pressure: 'mmhg' })
  })
  it('no country → metric', () => {
    expect(firstPick(null)).toEqual({ system: 'metric', custom: null })
  })
})

describe('units cookie', () => {
  it.each([
    { system: 'metric', custom: null, setFor: 'BD' },
    { system: 'us', custom: null, setFor: 'US' },
    { system: 'custom', custom: { ...SYSTEMS.metric, pressure: 'kpa' }, setFor: 'CA' },
    { system: 'uk', custom: null, setFor: null },
    {
      system: 'custom',
      custom: { temp: 'c', wind: 'kn', precip: 'mm', distance: 'km', pressure: 'mmhg', tide: 'm' },
      setFor: null
    },
    { system: 'metric', custom: { ...SYSTEMS.metric, wind: 'kn' }, setFor: null }
  ])('round trips $system@$setFor', (state) => {
    expect(parseUnitsCookie(formatUnitsCookie(state))).toEqual(state)
  })

  it('writes the spec format', () => {
    expect(formatUnitsCookie({ system: 'metric', custom: null, setFor: 'BD' })).toBe('metric@BD')
    expect(
      formatUnitsCookie({
        system: 'custom',
        custom: { ...SYSTEMS.metric, pressure: 'kpa' },
        setFor: 'CA'
      })
    ).toBe('custom|c.kmh.mm.km.kpa.m@CA')
  })

  it.each(['xyz', 'auto', 'custom', 'custom|c.zz.mm.km.hpa.m', '', undefined, null])(
    '%s counts as no cookie',
    (v) => {
      expect(parseUnitsCookie(v)).toBeNull()
    }
  )

  it('drops a broken mix but keeps the group', () => {
    expect(parseUnitsCookie('metric|c.kmh')).toEqual({
      system: 'metric',
      custom: null,
      setFor: null
    })
  })
})

describe('initialUnits', () => {
  it('with no cookie the country decides and the cookie names it', () => {
    expect(initialUnits(undefined, () => 'US')).toEqual({
      state: { system: 'us', custom: null, setFor: 'US' },
      write: 'us@US'
    })
  })
  it('with a cookie the country is never read', () => {
    const read = vi.fn(() => 'US')
    expect(initialUnits('uk', read)).toEqual({
      state: { system: 'uk', custom: null, setFor: null },
      write: null
    })
    expect(read).not.toHaveBeenCalled()
  })
  it('with no country: Metric', () => {
    expect(initialUnits(undefined, () => undefined)).toEqual({
      state: { system: 'metric', custom: null, setFor: null },
      write: 'metric'
    })
  })
  it('ignores a malformed country', () => {
    expect(initialUnits(undefined, () => 'us').state.setFor).toBeNull()
  })
  it('re-picks over the old auto', () => {
    expect(initialUnits('auto', () => 'CA').state.system).toBe('custom')
  })
})

describe('conversions', () => {
  it('wind', () => {
    expect(roundUnit('wind', 'ms', toWind(10.8, 6.7, 'ms'))).toBe(3)
    expect(roundUnit('wind', 'kn', toWind(10.8, 6.7, 'kn'))).toBe(6)
    expect(toWind(10.8, 6.7, 'mph')).toBe(6.7)
  })
  it('pressure', () => {
    expect(roundUnit('pressure', 'kpa', toPressure(1014, 29.94, 'kpa'))).toBe(101.4)
    expect(roundUnit('pressure', 'mmhg', toPressure(1014, 29.94, 'mmhg'))).toBe(761)
    expect(toPressure(1014, 29.94, 'inhg')).toBe(29.94)
  })
  it('tide and distance', () => {
    expect(roundUnit('tide', 'ft', toTide(2.86, 'ft'))).toBe(9.4)
    expect(roundUnit('distance', 'mi', kmTo(189, 'mi'))).toBe(117)
  })
  it('unitsOf follows the group, or the mix for custom', () => {
    expect(unitsOf({ system: 'uk' })).toBe(SYSTEMS.uk)
    const mix = { ...SYSTEMS.metric, wind: 'kn' }
    expect(unitsOf({ system: 'custom', custom: mix })).toBe(mix)
    expect(unitsOf({ system: 'metric', custom: mix })).toBe(SYSTEMS.metric)
  })
})

describe('rounding', () => {
  const f = (m, u, v) => formatUnit(m, u, v, 'en-US')
  it('temp and wind are whole', () => {
    expect(f('temp', 'c', 30.6)).toBe('31')
    expect(f('wind', 'kmh', 10.8)).toBe('11')
  })
  it('rain: mm 1 decimal under 10, whole from 10; in 2 decimals; 0 is 0', () => {
    expect(f('precip', 'mm', 2.34)).toBe('2.3')
    expect(f('precip', 'mm', 12.6)).toBe('13')
    expect(f('precip', 'in', 0.5)).toBe('0.50')
    expect(f('precip', 'mm', 0)).toBe('0')
    expect(f('precip', 'in', 0)).toBe('0')
  })
  it('distance: whole from 10, 1 decimal under 10', () => {
    expect(f('distance', 'km', 10)).toBe('10')
    expect(f('distance', 'mi', 6.21)).toBe('6.2')
    expect(f('distance', 'mi', 6)).toBe('6')
  })
  it('pressure: hPa and mmHg whole, inHg 2, kPa 1', () => {
    expect(f('pressure', 'hpa', 1013.6)).toBe('1014')
    expect(f('pressure', 'mmhg', 760.4)).toBe('760')
    expect(f('pressure', 'inhg', 29.9)).toBe('29.90')
    expect(f('pressure', 'kpa', 101)).toBe('101.0')
  })
  it('tide: m 2 decimals, ft 1', () => {
    expect(f('tide', 'm', 2.861)).toBe('2.86')
    expect(f('tide', 'ft', 9.38)).toBe('9.4')
  })
  it('uses the locale digits without grouping', () => {
    expect(formatUnit('pressure', 'hpa', 1014, 'bn-BD')).toBe('১০১৪')
  })
  it('digits never shows a fraction for a whole measure', () => {
    expect(digits('temp', 'f', 87.4)).toEqual({ min: 0, max: 0 })
  })
})
