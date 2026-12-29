import { describe, expect, it } from 'vitest'
import {
  bigOpacity,
  bigPlace,
  dockLimits,
  dockMode,
  dockShape,
  smallOpacity
} from '@/utils/timeDock'

describe('dockLimits', () => {
  it('shrinks as soon as the page moves where the bar is on the first screen', () => {
    // 1440 × 900: the bar ends 16px above the fold
    expect(dockLimits({ top: 720, height: 164, view: 900 })).toEqual({ leave: 48, back: 24 })
    // where its foot is just cut off, first let it come into view
    const { leave } = dockLimits({ top: 640, height: 164, view: 768 })
    expect(leave).toBeGreaterThan(640 + 164 - 768)
  })

  it('leaves the bar in the page where it is further down, all of it on screen until it goes', () => {
    const view = 844
    const { leave, back } = dockLimits({ top: 831, height: 268, view })
    const topWhenLeaving = 831 - leave
    expect(topWhenLeaving).toBeGreaterThan(56) // clear of the header
    expect(topWhenLeaving + 268).toBeLessThan(view)
    // there is a good stretch of scrolling in which it is whole and stays put
    expect(leave - (831 + 268 - view)).toBeGreaterThan(300)
    expect(back).toBeLessThan(leave)
  })
})

describe('dockMode', () => {
  const limits = { leave: 48, back: 24 }
  const at = (mode, scroll, more) => dockMode({ mode, scroll, limits, ...more })

  it.each([
    ['dock', 0, 'dock'],
    ['dock', 40, 'dock'],
    ['dock', 60, 'small'],
    ['small', 60, 'small'],
    ['small', 40, 'small'], // between the two limits it stays what it is
    ['small', 10, 'dock'],
    ['small', -30, 'dock'] // the bounce at the top of a phone's page
  ])('%s at %i is %s', (mode, scroll, next) => {
    expect(at(mode, scroll)).toBe(next)
  })

  it('stays open through a twitch, shrinks when the page is scrolled either way', () => {
    expect(at('open', 2020, { opened: 2000 })).toBe('open')
    expect(at('open', 2040, { opened: 2000 })).toBe('small')
    expect(at('open', 1960, { opened: 2000 })).toBe('small')
  })

  it('goes straight home from open at the top of the page', () => {
    expect(at('open', 5, { opened: 60 })).toBe('dock')
  })

  it('changes nothing while it is held', () => {
    expect(at('dock', 900, { held: true })).toBe('dock')
    expect(at('open', 900, { opened: 0, held: true })).toBe('open')
    expect(at('open', 0, { opened: 900, held: true })).toBe('open')
  })
})

describe('dockShape', () => {
  const bar = { cx: 720, bottom: 880, w: 1216, h: 164, r: 16, pad: 16 }
  const pill = { cx: 720, bottom: 884, w: 329, h: 48, r: 24, pad: 0 }

  it('begins and ends exactly on the two shapes', () => {
    expect(dockShape(bar, pill, 0)).toEqual(bar)
    expect(dockShape(bar, pill, 1)).toEqual(pill)
  })

  it('keeps its foot on the ground while it shrinks in place', () => {
    for (let p = 0; p <= 1; p += 0.05) {
      const s = dockShape(bar, pill, p)
      expect(s.bottom).toBeGreaterThanOrEqual(880)
      expect(s.bottom).toBeLessThanOrEqual(884)
      expect(s.r).toBeLessThanOrEqual(s.h / 2)
    }
  })
})

it('never shows both contents legibly at once', () => {
  expect([bigOpacity(1), smallOpacity(1)]).toEqual([1, 0])
  expect([bigOpacity(0), smallOpacity(0)]).toEqual([0, 1])
  for (let b = 0; b <= 1; b += 0.02) expect(Math.min(bigOpacity(b), smallOpacity(b))).toBe(0)
})

it('leaves the day in the big bar until the controls beside it have gone', () => {
  expect([bigPlace(1), bigPlace(0.6), bigPlace(0)]).toEqual([1, 1, 0])
  expect(bigOpacity(0.6)).toBeLessThan(0.4)
})
