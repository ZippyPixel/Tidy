import { describe, expect, it } from 'vitest'
import { dragAt } from '@/composables/useGridDrag'
import { GRIDS, parseLayout } from '@/utils/share/shareGrid'

const G = GRIDS.story
// the card on screen at 2× (720 × 1280 px) from (100, 50)
const rect = { left: 100, top: 50, width: 720, height: 1280 }
const at = (ux, uy) => ({ x: rect.left + ux * 2, y: rect.top + uy * 2 })
const base = parseLayout('wind 0 6, rain 3 6, uv 0 7')

describe('dragAt', () => {
  it('keeps the grab offset and snaps to the nearest cell', () => {
    // grabbed 10 units into wind; the pointer at the middle of column 1, row 6
    const meta = { id: 'wind', from: 'card', gx: 10, gy: 10 }
    const d = dragAt({
      meta,
      pointer: at(20 + 80 + 10, 64 + 6 * G.ch + 10),
      rect,
      G,
      base,
      origin: { x: 0, y: 6 }
    })
    expect(d.left).toBeCloseTo(100)
    expect([d.cx, d.cy]).toEqual([1, 6])
    expect(d.over).toBe(true)
    expect(d.ok).toBe(true)
    expect(d.preview.find((o) => o.id === 'wind')).toEqual({ id: 'wind', x: 1, y: 6 })
  })

  it('swaps with a widget in the way', () => {
    const meta = { id: 'wind', from: 'card', gx: 0, gy: 0 }
    const d = dragAt({
      meta,
      pointer: at(20 + 3 * 80, 64 + 6 * G.ch),
      rect,
      G,
      base,
      origin: { x: 0, y: 6 }
    })
    expect(d.preview.find((o) => o.id === 'rain')).toEqual({ id: 'rain', x: 0, y: 6 })
  })

  it('reads the trash near the bottom centre, for widgets from the card only', () => {
    const pointer = { x: rect.left + rect.width / 2, y: rect.top + rect.height - 36 }
    const fromCard = dragAt({
      meta: { id: 'wind', from: 'card', gx: 0, gy: 0 },
      pointer,
      rect,
      G,
      base,
      origin: { x: 0, y: 6 }
    })
    expect(fromCard.trash).toBe(true)
    expect(fromCard.preview).toBe(null)
    const fromTray = dragAt({
      meta: { id: 'cloud', from: 'tray', gx: 0, gy: 0 },
      pointer,
      rect,
      G,
      base,
      origin: null
    })
    expect(fromTray.trash).toBe(false)
  })

  it('is not over the card far outside it, and refuses where nothing fits', () => {
    const off = dragAt({
      meta: { id: 'cloud', from: 'tray', gx: 0, gy: 0 },
      pointer: { x: 0, y: 0 },
      rect,
      G,
      base,
      origin: null
    })
    expect(off.over).toBe(false)
    expect(off.ok).toBe(false)
    const S = GRIDS.square
    const full = parseLayout(
      'temp 0 0, uv 2 0, aqi 2 1, sun 0 2, golden 2 2, tide 0 3, visibility 2 3, wind 0 4, rain 1 4, cloud 2 4, moon 3 4'
    )
    const sq = { left: 0, top: 0, width: 360, height: 360 }
    const d = dragAt({
      meta: { id: 'humidity', from: 'tray', gx: 0, gy: 0 },
      pointer: { x: 25, y: 25 },
      rect: sq,
      G: S,
      base: full,
      origin: null
    })
    expect(d.over).toBe(true)
    expect(d.ok).toBe(false)
  })

  it('reuses the preview while the cell does not change', () => {
    const meta = { id: 'wind', from: 'card', gx: 0, gy: 0 }
    const first = dragAt({
      meta,
      pointer: at(100, 64 + 6 * G.ch),
      rect,
      G,
      base,
      origin: { x: 0, y: 6 }
    })
    const again = dragAt({
      meta: first,
      pointer: at(102, 64 + 6 * G.ch + 2),
      rect,
      G,
      base: [],
      origin: null
    })
    expect(again.preview).toBe(first.preview)
  })
})
