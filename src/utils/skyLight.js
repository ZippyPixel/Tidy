// The light at the horizon through a day, for the sky path's backdrop. Kept dark enough
// throughout for the pale moon line on top.

// colour by the sun's height: night, the blue hour, day
const STOPS = [
  [-18, [9, 14, 28]],
  [-10, [18, 28, 60]],
  [-4, [38, 52, 98]],
  [2, [52, 78, 124]],
  [12, [50, 94, 146]],
  [90, [44, 92, 148]]
]

export function horizonLight(sunAlt) {
  if (sunAlt <= STOPS[0][0]) return STOPS[0][1]
  for (let i = 1; i < STOPS.length; i++) {
    const [alt, color] = STOPS[i]
    if (sunAlt > alt) continue
    const [from, before] = STOPS[i - 1]
    const f = (sunAlt - from) / (alt - from)
    return before.map((c, j) => Math.round(c + (color[j] - c) * f))
  }
  return STOPS[STOPS.length - 1][1]
}

/** a left-to-right gradient of a day's light from sky.day().pts ([sun altitude, …] every 10 min) */
export function dayLight(pts) {
  const last = pts.length - 1
  return `linear-gradient(90deg, ${pts
    .map(([alt], i) => `rgb(${horizonLight(alt).join(' ')}) ${((i / last) * 100).toFixed(2)}%`)
    .join(', ')})`
}
