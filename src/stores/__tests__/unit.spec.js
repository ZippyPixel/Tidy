import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import useUnitStore from '@/stores/unit'
import { SYSTEMS } from '@/utils/units'

const cookie = () =>
  decodeURIComponent(
    document.cookie
      .split('; ')
      .find((c) => c.startsWith('tidy-units='))
      ?.slice('tidy-units='.length) ?? ''
  )

describe('unit store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    document.cookie = 'tidy-units=; max-age=0; path=/'
  })

  it('starts on Metric', () => {
    expect(useUnitStore().units).toEqual(SYSTEMS.metric)
  })

  it('a group tap clears setFor and writes the cookie without the country', () => {
    const store = useUnitStore()
    store.setInitial({ system: 'metric', custom: null, setFor: 'BD' })
    store.setSystem('metric')
    expect(store.setFor).toBeNull()
    expect(cookie()).toBe('metric')
    store.setSystem('us')
    expect(store.units).toEqual(SYSTEMS.us)
    expect(cookie()).toBe('us')
  })

  it('a row tap selects Custom, starting from the units on screen', () => {
    const store = useUnitStore()
    store.setInitial({ system: 'uk', setFor: 'GB' })
    store.setUnit('wind', 'kn')
    expect(store.system).toBe('custom')
    expect(store.setFor).toBeNull()
    expect(store.units).toEqual({ ...SYSTEMS.uk, wind: 'kn' })
    expect(cookie()).toBe('custom|c.kn.mm.mi.hpa.m')
  })

  it('Custom brings back the saved mix after a group tap', () => {
    const store = useUnitStore()
    store.setUnit('pressure', 'mmhg')
    store.setSystem('us')
    expect(store.units).toEqual(SYSTEMS.us)
    expect(cookie()).toBe('us|c.kmh.mm.km.mmhg.m')
    store.setSystem('custom')
    expect(store.units).toEqual({ ...SYSTEMS.metric, pressure: 'mmhg' })
  })

  it('Custom with no saved mix copies the units on screen', () => {
    const store = useUnitStore()
    store.setSystem('us')
    store.setSystem('custom')
    expect(store.units).toEqual(SYSTEMS.us)
  })

  it('ignores unknown groups and units', () => {
    const store = useUnitStore()
    store.setSystem('auto')
    store.setUnit('wind', 'beaufort')
    expect(store.system).toBe('metric')
    expect(store.custom).toBeNull()
  })
})
