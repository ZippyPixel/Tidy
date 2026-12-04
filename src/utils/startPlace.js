// Where a visit starts, first match wins:
//   1. a share link's place
//   2. Precise location ON with saved coordinates (cookie tidy-coords)
//   3. the visitor's approximate position from Vercel's IP geolocation headers
//   4. Dhaka, which is also what local `npm run dev` gets (Vercel adds the headers
//      only on deployments)
// Pure, so the server plugin and the client (Settings toggle, "show mine") agree.

export const DEFAULT_PLACE = Object.freeze({ lat: 23.8103, lon: 90.4125 })

export const PRECISE_COOKIE_KEY = 'tidy-precise'
export const COORDS_COOKIE_KEY = 'tidy-coords'

// Only these two headers are read. The city/region headers are ignored on purpose, and
// the IP itself is never touched.
export const IP_LAT_HEADER = 'x-vercel-ip-latitude'
export const IP_LON_HEADER = 'x-vercel-ip-longitude'

const one = (value) => (Array.isArray(value) ? value[0] : value)

/** a finite number from a header/cookie string, or null ('' and junk are absent) */
function toNumber(value) {
  const v = one(value)
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v !== 'string' || !v.trim()) return null
  const n = Number(v.trim())
  return Number.isFinite(n) ? n : null
}

/** { lat, lon } when both are numbers in range, otherwise null */
export function validCoords(lat, lon) {
  const la = toNumber(lat)
  const lo = toNumber(lon)
  if (la === null || lo === null) return null
  if (la < -90 || la > 90 || lo < -180 || lo > 180) return null
  return { lat: la, lon: lo }
}

/** the IP position from the request headers (lower-case keys), or null */
export function parseIpCoords(headers = {}) {
  return validCoords(headers?.[IP_LAT_HEADER], headers?.[IP_LON_HEADER])
}

/** a coordinate rounded to 2 decimals (about 1 km); never "-0" */
export function roundTo2(x) {
  const r = Math.round(x * 100) / 100
  return Object.is(r, -0) ? 0 : r
}

// tidy-precise: '1' = on; anything else (missing, '0', junk) = off
export const parsePreciseCookie = (value) => one(value) === '1' || one(value) === 1
export const formatPreciseCookie = (on) => (on ? '1' : '0')

// tidy-coords: "lat,lon", 2 decimals
export function parseCoordsCookie(value) {
  const v = one(value)
  if (typeof v !== 'string') return null
  const parts = v.split(',')
  if (parts.length !== 2) return null
  return validCoords(parts[0], parts[1])
}

export const formatCoordsCookie = ({ lat, lon }) => `${roundTo2(lat)},${roundTo2(lon)}`

/** where to go when there is no share link and no precise position: the IP or Dhaka */
export function fallbackPlace(ip) {
  const coords = ip && validCoords(ip.lat, ip.lon)
  return coords ? { ...coords, source: 'ip' } : { ...DEFAULT_PLACE, source: 'default' }
}

/**
 * The start place: { lat, lon, source } with source 'share' | 'precise' | 'ip' | 'default'.
 * `share` is a share link's place ({ lat, lon, ... } or null), `precise` the toggle,
 * `saved` the cookie's coordinates, `ip` parseIpCoords' result.
 */
export function resolveStartPlace({ share = null, precise = false, saved = null, ip = null } = {}) {
  const shared = share && validCoords(share.lat, share.lon)
  if (shared) return { ...shared, source: 'share' }
  const own = precise && saved && validCoords(saved.lat, saved.lon)
  if (own) return { ...own, source: 'precise' }
  return fallbackPlace(ip)
}

// Without device permission the forecast is for the region the visitor is in, not a
// guessed street: the query carries this prefix and /api/forecast swaps the point for its
// region's seat and name (server/utils/places regionAt), the same regions the Sun & Moon
// finder lists. Precise positions, share links and searches never use it.
export const REGION_PREFIX = 'region:'

/** whether a place is a guess (the IP position or Dhaka) that should show as its region */
export const isApproximatePlace = (place) => place?.source === 'ip' || place?.source === 'default'

/** the forecast query for a place, as the store sends it */
export const placeQuery = (place) =>
  `${isApproximatePlace(place) ? REGION_PREFIX : ''}${place.lat},${place.lon}`

/** { lat, lon } of a region query ("region:23.81,90.41"), or null for any other query */
export function parseRegionQuery(q) {
  if (typeof q !== 'string' || !q.startsWith(REGION_PREFIX)) return null
  const [lat, lon, extra] = q.slice(REGION_PREFIX.length).split(',')
  return extra === undefined ? validCoords(lat, lon) : null
}
