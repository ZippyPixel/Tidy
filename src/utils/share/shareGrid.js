// The share card's grid: widgets on an invisible 4-column grid, like apps on a phone's home
// screen. Every widget has a fixed footprint in cells; a layout is `[{ id, x, y }]` in cells,
// one per size. Ported from design/TidyShare.dc.html and TidyShareCard.dc.html. Pure, no DOM.

/** every widget's footprint, [columns, rows] */
export const SIZE = {
  place: [2, 1],
  date: [2, 1],
  temp: [2, 2],
  condition: [1, 1],
  summary: [2, 1],
  hilo: [1, 1],
  feels: [1, 1],
  wind: [1, 1],
  visibility: [2, 1],
  uv: [2, 1],
  aqi: [2, 1],
  rain: [1, 1],
  humidity: [1, 1],
  cloud: [1, 1],
  sun: [2, 1],
  golden: [2, 1],
  moon: [1, 1],
  tide: [2, 1],
  wear: [2, 2]
}

export const WIDGET_IDS = Object.keys(SIZE)

/** the tray's groups, in order */
export const GROUPS = {
  basics: ['place', 'date', 'temp', 'condition', 'summary', 'hilo', 'feels'],
  weather: ['wind', 'visibility', 'uv', 'aqi', 'rain', 'humidity', 'cloud'],
  sky: ['sun', 'golden', 'moon'],
  more: ['tide', 'wear']
}

/**
 * Cell grids in card units (the card is 360 wide; `hb` is its height). The story keeps clear
 * of Instagram's overlays: 180 px at the top and 200 px at the bottom of 1920.
 */
export const GRIDS = {
  story: { cols: 4, rows: 9, x0: 20, y0: 64, cw: 80, ch: 480 / 9, hb: 640 },
  post: { cols: 4, rows: 7, x0: 20, y0: 22, cw: 80, ch: 382 / 7, hb: 450 },
  square: { cols: 4, rows: 5, x0: 20, y0: 22, cw: 80, ch: 292 / 5, hb: 360 },
  sticker: { cols: 4, rows: 6, x0: 20, y0: 18, cw: 80, ch: 320 / 6, hb: 380 }
}

/** the grid a look and format use: a sticker has its own, whatever the format */
export const gridKey = (look, format) => (look === 'sticker' ? 'sticker' : format)

export const HEAD = 'place 0 0, date 2 0, temp 0 1'

/** each moment's hand-tuned layout per size */
export const PRESETS = {
  today: {
    story: `${HEAD}, summary 0 3, hilo 0 4, wind 0 6, visibility 2 6, uv 0 7, aqi 2 7, sun 0 8, moon 3 8`,
    post: `${HEAD}, summary 0 3, hilo 0 4, wind 0 5, visibility 2 5, uv 0 6, aqi 2 6`,
    square: `${HEAD}, summary 2 1, hilo 3 2, wind 0 3, visibility 2 3, uv 0 4, aqi 2 4`,
    sticker: `${HEAD}, summary 2 1, hilo 3 2, wind 0 3, visibility 2 3, uv 0 4, aqi 2 4`
  },
  beach: {
    story: `${HEAD}, summary 0 3, hilo 0 4, uv 0 7, sun 2 7, tide 0 8, wind 3 8`,
    post: `${HEAD}, summary 0 3, hilo 0 4, uv 0 5, sun 2 5, tide 0 6, wind 3 6`,
    square: `${HEAD}, summary 2 1, hilo 3 2, uv 0 3, sun 2 3, tide 0 4, wind 3 4`,
    sticker: `${HEAD}, summary 2 1, hilo 3 2, uv 0 3, sun 2 3, tide 0 4, wind 3 4`
  },
  sky: {
    story: `${HEAD}, summary 0 3, hilo 0 4, golden 0 6, moon 3 6, visibility 0 7, cloud 3 7, sun 0 8`,
    post: `${HEAD}, summary 0 3, golden 0 4, moon 3 4, visibility 0 5, cloud 3 5, sun 0 6`,
    square: `${HEAD}, summary 2 1, moon 3 2, golden 0 3, cloud 3 3, sun 0 4, visibility 2 4`,
    sticker: `${HEAD}, summary 2 1, moon 3 2, golden 0 3, cloud 3 3, sun 0 4, visibility 2 4`
  },
  outfit: {
    story: `${HEAD}, summary 0 3, hilo 0 4, wear 0 6, rain 3 6, wind 3 7, uv 0 8`,
    post: `${HEAD}, summary 0 3, hilo 0 4, uv 2 4, wear 0 5, rain 3 5, wind 3 6`,
    square: `${HEAD}, summary 2 1, uv 2 2, wear 0 3, rain 3 3, wind 3 4`,
    sticker: `${HEAD}, summary 2 1, uv 2 2, wear 0 3, rain 3 3, wind 3 4`
  }
}

/** "place 0 0, date 2 0" → [{ id: 'place', x: 0, y: 0 }, …] */
export const parseLayout = (s) =>
  s.split(',').map((t) => {
    const [id, x, y] = t.trim().split(/\s+/)
    return { id, x: +x, y: +y }
  })

/** the inverse of parseLayout */
export const stringifyLayout = (layout) => layout.map((o) => `${o.id} ${o.x} ${o.y}`).join(', ')

/** a moment's preset for a size, as a fresh layout */
export const presetLayout = (moment, key) =>
  parseLayout((PRESETS[moment] || PRESETS.today)[key] || PRESETS.today.story)

export const sameLayout = (a, b) =>
  a.length === b.length && a.every((o, i) => o.id === b[i].id && o.x === b[i].x && o.y === b[i].y)

export const overlaps = (a, b) => {
  const [aw, ah] = SIZE[a.id]
  const [bw, bh] = SIZE[b.id]
  return a.x < b.x + bw && b.x < a.x + aw && a.y < b.y + bh && b.y < a.y + ah
}

export const inside = (it, G) => {
  const [w, h] = SIZE[it.id]
  return it.x >= 0 && it.y >= 0 && it.x + w <= G.cols && it.y + h <= G.rows
}

/** the free spot for `id` closest to `from` (Manhattan; rows weigh 1.01, so it keeps its row) */
export function nearestFree(placed, id, from, G) {
  const [w, h] = SIZE[id]
  let best = null
  let bd = Infinity
  for (let y = 0; y + h <= G.rows; y++) {
    for (let x = 0; x + w <= G.cols; x++) {
      const c = { id, x, y }
      if (placed.some((o) => overlaps(o, c))) continue
      const d = Math.abs(x - from.x) + Math.abs(y - from.y) * 1.01
      if (d < bd) {
        bd = d
        best = c
      }
    }
  }
  return best
}

/** `placed` in the order of `layout` (so reading order stays stable), `id` last if it is new */
export function keepOrder(layout, placed, id) {
  const by = {}
  placed.forEach((o) => {
    by[o.id] = o
  })
  const out = layout.filter((o) => by[o.id]).map((o) => by[o.id])
  if (id && !layout.some((o) => o.id === id) && by[id]) out.push(by[id])
  return out
}

/**
 * Drops `id` at (x, y). What is underneath moves: a single widget swaps into the dragged one's
 * old spot (`origin`) when it fits there; otherwise each, biggest first, goes to its nearest free
 * spot. Returns the new layout, or null when there is no room (the drop is refused).
 */
export function placeWithPush(layout, id, x, y, G, origin) {
  const moving = { id, x, y }
  if (!inside(moving, G)) return null
  const rest = layout.filter((o) => o.id !== id)
  const hit = rest.filter((o) => overlaps(o, moving))
  const placed = rest.filter((o) => !hit.includes(o)).concat(moving)
  if (hit.length === 1 && origin) {
    const sw = { id: hit[0].id, x: origin.x, y: origin.y }
    if (inside(sw, G) && !placed.some((o) => overlaps(o, sw))) {
      return keepOrder(layout, placed.concat(sw), id)
    }
  }
  hit.sort((a, b) => SIZE[b.id][0] * SIZE[b.id][1] - SIZE[a.id][0] * SIZE[a.id][1])
  for (const o of hit) {
    const c = nearestFree(placed, o.id, o, G)
    if (!c) return null
    placed.push(c)
  }
  return keepOrder(layout, placed, id)
}

/** the first free spot, rows from the bottom up, so a tapped tile joins the details */
export function firstFree(layout, id, G) {
  const [w, h] = SIZE[id]
  for (let y = G.rows - h; y >= 0; y--) {
    for (let x = 0; x + w <= G.cols; x++) {
      const c = { id, x, y }
      if (!layout.some((o) => overlaps(o, c))) return c
    }
  }
  return null
}

/**
 * Carries a layout from grid A to grid B: the top half keeps its row from the top, the bottom
 * half from the bottom, collisions go to the nearest free spot, and what can't fit is dropped.
 */
export function convert(layout, A, B) {
  const out = []
  const dropped = []
  const edge = (o) => Math.min(o.y, A.rows - o.y - SIZE[o.id][1])
  for (const o of layout.slice().sort((a, b) => edge(a) - edge(b))) {
    const h = SIZE[o.id][1]
    const top = o.y + h / 2 <= A.rows / 2
    const want = {
      id: o.id,
      x: o.x,
      y: Math.max(0, Math.min(B.rows - h, top ? o.y : o.y + B.rows - A.rows))
    }
    const c =
      inside(want, B) && !out.some((p) => overlaps(p, want))
        ? want
        : nearestFree(out, o.id, want, B)
    if (c) out.push(c)
    else dropped.push(o.id)
  }
  return {
    layout: keepOrder(
      layout.filter((o) => !dropped.includes(o.id)),
      out,
      null
    ),
    dropped
  }
}

/**
 * Keeps what fits: known ids, whole numbers, inside the grid, no duplicates, no overlaps (later
 * ones lose). The widget being dragged (`liftedId`) keeps its place in the list but holds no cells.
 */
export function normalize(list, G, liftedId = null) {
  const out = []
  const occ = new Set()
  for (const it of Array.isArray(list) ? list : []) {
    const sz = it && SIZE[it.id]
    if (!sz || out.some((o) => o.id === it.id)) continue
    const x = Math.round(it.x)
    const y = Math.round(it.y)
    if (it.id === liftedId) {
      out.push({
        id: it.id,
        x: Math.max(0, Math.min(G.cols - sz[0], x)),
        y: Math.max(0, Math.min(G.rows - sz[1], y))
      })
      continue
    }
    if (x < 0 || y < 0 || x + sz[0] > G.cols || y + sz[1] > G.rows) continue
    const cells = []
    for (let i = 0; i < sz[0]; i++) for (let j = 0; j < sz[1]; j++) cells.push(`${x + i},${y + j}`)
    if (cells.some((c) => occ.has(c))) continue
    cells.forEach((c) => occ.add(c))
    out.push({ id: it.id, x, y })
  }
  return out
}

/** the cells a layout covers, as "x,y" strings; the lifted widget holds none */
export function occupied(layout, liftedId = null) {
  const occ = new Set()
  for (const it of layout) {
    if (it.id === liftedId) continue
    const [w, h] = SIZE[it.id]
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) occ.add(`${it.x + i},${it.y + j}`)
  }
  return occ
}

/** alignment follows position: touching the left edge → start, the right edge → end, else centre */
export function alignFor(item, G) {
  const [w] = SIZE[item.id]
  if (item.x === 0 && w < G.cols) return 'start'
  if (item.x + w === G.cols && item.x > 0) return 'end'
  return 'center'
}

// where the sun (or moon) may sit: the top-left cell of a free 2×2 patch, in order
const SUN_PREFS = [
  [2, 1],
  [2, 0],
  [2, 2],
  [2, 3],
  [1, 1],
  [0, 1],
  [0, 2]
]
// a dawn or dusk sun sits low
const SUN_PREFS_LOW = [
  [2, 3],
  [2, 2],
  [2, 4],
  [2, 1],
  [0, 3],
  [1, 2]
]

/**
 * The sun's (or moon's) centre in card units: the middle of the first free 2×2 patch of sky,
 * right side first (lower patches first when `low`). With no free patch it peeks in from the
 * top-right corner.
 */
export function sunSpot(layout, G, low = false, liftedId = null) {
  const occ = occupied(layout, liftedId)
  const free = (c, r) =>
    [
      [c, r],
      [c + 1, r],
      [c, r + 1],
      [c + 1, r + 1]
    ].every(([a, b]) => a < G.cols && b < G.rows && !occ.has(`${a},${b}`))
  const spot = (low ? SUN_PREFS_LOW : SUN_PREFS).find(([c, r]) => free(c, r))
  if (!spot) return { x: 330, y: 8, cell: null }
  return { x: G.x0 + (spot[0] + 1) * G.cw, y: G.y0 + (spot[1] + 1) * G.ch, cell: spot }
}

/** is the card point (x, y) on a widget? */
export function inWidget(occ, G, x, y) {
  const c = Math.floor((x - G.x0) / G.cw)
  const r = Math.floor((y - G.y0) / G.ch)
  return occ.has(`${c},${r}`)
}

/** the rows a sticker is cropped to: `{ off, rows }` (the whole grid when it is empty) */
export function stickerRows(layout, G = GRIDS.sticker) {
  if (!layout.length) return { off: 0, rows: G.rows }
  const off = Math.min(...layout.map((i) => i.y))
  const end = Math.max(...layout.map((i) => i.y + SIZE[i.id][1]))
  return { off, rows: end - off }
}

/** a widget's box in card units: its cells, `rowOff` rows up (the sticker's crop) */
export function cellRect(G, it, rowOff = 0) {
  const [w, h] = SIZE[it.id]
  return { l: G.x0 + it.x * G.cw, t: G.y0 + (it.y - rowOff) * G.ch, w: w * G.cw, h: h * G.ch }
}

/** the cell under a widget dragged to (left, top) in card units, clamped inside the grid */
export function targetCell(G, id, left, top) {
  const [w, h] = SIZE[id]
  return {
    x: Math.max(0, Math.min(G.cols - w, Math.round((left - G.x0) / G.cw))),
    y: Math.max(0, Math.min(G.rows - h, Math.round((top - G.y0) / G.ch)))
  }
}

/** `id` added at its first free spot (bottom-up), or null when there is no room */
export function addWidget(layout, id, G) {
  if (layout.some((o) => o.id === id)) return layout
  const c = firstFree(layout, id, G)
  return c ? [...layout, c] : null
}

export const removeWidget = (layout, id) => layout.filter((o) => o.id !== id)

/** Location back on: at (0, 0) when that is free, else the first free spot, else left off */
export function putPlaceBack(layout, G) {
  if (layout.some((o) => o.id === 'place')) return layout
  const want = { id: 'place', x: 0, y: 0 }
  const c = !layout.some((o) => overlaps(o, want)) ? want : firstFree(layout, 'place', G)
  return c ? [c, ...layout] : layout
}
