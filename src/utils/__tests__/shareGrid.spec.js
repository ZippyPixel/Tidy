import { describe, expect, it } from 'vitest'
import {
  addWidget,
  alignFor,
  cellRect,
  convert,
  firstFree,
  GRIDS,
  GROUPS,
  nearestFree,
  normalize,
  occupied,
  parseLayout,
  placeWithPush,
  PRESETS,
  presetLayout,
  putPlaceBack,
  SIZE,
  stickerRows,
  stringifyLayout,
  sunSpot,
  targetCell,
  WIDGET_IDS
} from '@/utils/share/shareGrid'

const L = (s) => parseLayout(s)
const at = (layout, id) => layout.find((o) => o.id === id)

describe('share grid: model', () => {
  it('has 19 widgets, every one in exactly one tray group', () => {
    expect(WIDGET_IDS).toHaveLength(19)
    expect(Object.values(GROUPS).flat().sort()).toEqual([...WIDGET_IDS].sort())
  })

  it('every preset fits its grid with no overlaps', () => {
    for (const moment of Object.keys(PRESETS)) {
      for (const key of Object.keys(GRIDS)) {
        const layout = presetLayout(moment, key)
        expect(normalize(layout, GRIDS[key])).toEqual(layout)
      }
    }
  })

  it('parseLayout round-trips', () => {
    const s = PRESETS.today.story
    expect(stringifyLayout(parseLayout(s))).toBe(s)
    expect(parseLayout('wind 3 8')).toEqual([{ id: 'wind', x: 3, y: 8 }])
  })

  it('an unknown moment falls back to Today', () => {
    expect(presetLayout('nope', 'post')).toEqual(presetLayout('today', 'post'))
  })
})

describe('share grid: normalize', () => {
  const G = GRIDS.story
  it('drops unknown, duplicate, outside and overlapping widgets (later ones lose)', () => {
    const out = normalize(
      [
        { id: 'wind', x: 0, y: 0 },
        { id: 'bogus', x: 1, y: 0 },
        { id: 'wind', x: 3, y: 3 },
        { id: 'uv', x: 3, y: 0 },
        { id: 'rain', x: 0, y: 0 },
        { id: 'moon', x: 1.2, y: 0.4 }
      ],
      G
    )
    expect(out).toEqual([
      { id: 'wind', x: 0, y: 0 },
      { id: 'moon', x: 1, y: 0 }
    ])
  })

  it('a lifted widget holds no cells, so another can sit where it was', () => {
    const out = normalize(
      [
        { id: 'wind', x: 0, y: 0 },
        { id: 'rain', x: 0, y: 0 }
      ],
      G,
      'wind'
    )
    expect(out.map((o) => o.id)).toEqual(['wind', 'rain'])
    expect(occupied(out, 'wind').has('0,0')).toBe(true)
    expect(occupied([{ id: 'wind', x: 0, y: 0 }], 'wind').size).toBe(0)
  })
})

describe('share grid: placeWithPush', () => {
  const G = GRIDS.story

  it('moves into a free spot', () => {
    const lay = L('wind 0 6, rain 3 6')
    expect(at(placeWithPush(lay, 'wind', 1, 6, G, { x: 0, y: 6 }), 'wind')).toEqual({
      id: 'wind',
      x: 1,
      y: 6
    })
  })

  it('swaps with the one widget in the way when it fits the old spot', () => {
    const lay = L('wind 0 6, rain 3 6')
    const out = placeWithPush(lay, 'wind', 3, 6, G, { x: 0, y: 6 })
    expect(out).toEqual([
      { id: 'wind', x: 3, y: 6 },
      { id: 'rain', x: 0, y: 6 }
    ])
  })

  it('pushes widgets in the way to their nearest free spot, preferring their row', () => {
    // visibility (2×1) lands on two 1×1s; neither fits the 2×1's old spot alone (two hit)
    const lay = L('visibility 0 8, wind 2 6, rain 3 6')
    const out = placeWithPush(lay, 'visibility', 2, 6, G, { x: 0, y: 8 })
    expect(at(out, 'visibility')).toEqual({ id: 'visibility', x: 2, y: 6 })
    expect(at(out, 'wind')).toEqual({ id: 'wind', x: 1, y: 6 })
    expect(at(out, 'rain')).toEqual({ id: 'rain', x: 3, y: 5 })
    expect(out.map((o) => o.id)).toEqual(['visibility', 'wind', 'rain'])
  })

  it('refuses a drop with no room for what it displaces', () => {
    const S = GRIDS.square
    // a full square (4×5): wind onto the temperature, whose only way out is wind's old 1×1 cell
    const full = L(
      'temp 0 0, uv 2 0, aqi 2 1, sun 0 2, golden 2 2, tide 0 3, visibility 2 3, wind 0 4, rain 1 4, cloud 2 4, moon 3 4'
    )
    expect(occupied(full).size).toBe(20)
    expect(placeWithPush(full, 'wind', 0, 0, S, { x: 0, y: 4 })).toBe(null)
  })

  it('refuses a spot outside the grid', () => {
    expect(placeWithPush(L('wind 0 0'), 'wind', 4, 0, G, { x: 0, y: 0 })).toBe(null)
  })

  it('nearestFree returns null on a full grid', () => {
    const tiny = { ...GRIDS.square, rows: 1 }
    expect(nearestFree(L('uv 0 0, aqi 2 0'), 'wind', { x: 0, y: 0 }, tiny)).toBe(null)
  })
})

describe('share grid: firstFree and adding', () => {
  const G = GRIDS.story
  it('works bottom-up, left to right', () => {
    expect(firstFree([], 'wind', G)).toEqual({ id: 'wind', x: 0, y: 8 })
    expect(firstFree(L('sun 0 8'), 'wind', G)).toEqual({ id: 'wind', x: 2, y: 8 })
    expect(firstFree(L('sun 0 8, aqi 2 8'), 'wear', G)).toEqual({ id: 'wear', x: 0, y: 6 })
  })

  it('addWidget appends at the first free spot, or null with no room', () => {
    const today = presetLayout('today', 'story')
    const out = addWidget(today, 'golden', G)
    expect(out.at(-1)).toEqual({ id: 'golden', x: 0, y: 5 })
    expect(addWidget(today, 'wind', G)).toBe(today)
    const tiny = { ...GRIDS.square, rows: 1 }
    expect(addWidget(L('uv 0 0, aqi 2 0'), 'wind', tiny)).toBe(null)
  })

  it('putPlaceBack takes (0,0), or the first free spot', () => {
    expect(putPlaceBack(L('date 2 0'), G)[0]).toEqual({ id: 'place', x: 0, y: 0 })
    expect(putPlaceBack(L('temp 0 0'), G)[0]).toEqual({ id: 'place', x: 0, y: 8 })
  })
})

describe('share grid: convert', () => {
  it('keeps top rows from the top and bottom rows from the bottom', () => {
    const { layout, dropped } = convert(presetLayout('today', 'story'), GRIDS.story, GRIDS.post)
    expect(dropped).toEqual([])
    expect(at(layout, 'temp')).toEqual({ id: 'temp', x: 0, y: 1 })
    expect(at(layout, 'sun')).toEqual({ id: 'sun', x: 0, y: 6 })
    expect(at(layout, 'moon')).toEqual({ id: 'moon', x: 3, y: 6 })
    expect(normalize(layout, GRIDS.post)).toEqual(layout)
  })

  it('drops what cannot fit and reports it', () => {
    const { layout, dropped } = convert(presetLayout('today', 'story'), GRIDS.story, GRIDS.square)
    expect(dropped.length).toBeGreaterThan(0)
    expect(layout).toHaveLength(presetLayout('today', 'story').length - dropped.length)
    expect(normalize(layout, GRIDS.square)).toEqual(layout)
  })
})

describe('share grid: alignment, sun, crop', () => {
  const G = GRIDS.story
  it('alignFor: left edge, right edge, centre', () => {
    expect(alignFor({ id: 'wind', x: 0, y: 0 }, G)).toBe('start')
    expect(alignFor({ id: 'wind', x: 3, y: 0 }, G)).toBe('end')
    expect(alignFor({ id: 'visibility', x: 2, y: 0 }, G)).toBe('end')
    expect(alignFor({ id: 'wind', x: 1, y: 0 }, G)).toBe('center')
    expect(alignFor({ id: 'visibility', x: 1, y: 0 }, G)).toBe('center')
  })

  it('sunSpot takes the first free 2×2 patch in preference order', () => {
    expect(sunSpot([], G).cell).toEqual([2, 1])
    expect(sunSpot(L('wind 2 1'), G).cell).toEqual([2, 2])
    expect(sunSpot(L('wind 2 1, rain 2 3'), G).cell).toEqual([0, 1])
    const today = presetLayout('today', 'story')
    // date 2 0 blocks (2,0); temp 0 1 blocks (0,1),(1,1); summary/hilo rows 3–4: (2,1) is free
    expect(sunSpot(today, G)).toEqual({ x: 20 + 3 * 80, y: 64 + 2 * G.ch, cell: [2, 1] })
  })

  it('a low sun prefers lower patches', () => {
    expect(sunSpot([], G, true).cell).toEqual([2, 3])
  })

  it('with no free patch the sun peeks in from the top-right', () => {
    const tiny = { ...GRIDS.square, rows: 1 }
    expect(sunSpot([], tiny)).toEqual({ x: 330, y: 8, cell: null })
  })

  it('stickerRows crops to the rows used', () => {
    expect(stickerRows(L('wind 0 2, wear 2 3'))).toEqual({ off: 2, rows: 3 })
    expect(stickerRows([])).toEqual({ off: 0, rows: GRIDS.sticker.rows })
  })

  it('cellRect and targetCell are inverses on the grid', () => {
    const r = cellRect(G, { id: 'uv', x: 2, y: 7 })
    expect(r).toEqual({ l: 180, t: 64 + 7 * G.ch, w: 160, h: G.ch })
    expect(targetCell(G, 'uv', r.l + 10, r.t - 10)).toEqual({ x: 2, y: 7 })
    expect(targetCell(G, 'uv', 999, 999)).toEqual({ x: 4 - SIZE.uv[0], y: 9 - SIZE.uv[1] })
  })
})
