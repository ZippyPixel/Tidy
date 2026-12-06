import { currentIntlTag } from '@/i18n'

// Settings › Units (design/units/SPEC.md). Six measures, each with its own unit; a group
// (Metric, US, UK) sets all six, and Custom keeps the user's own mix. Everything that shows
// a measurement reads `useUnitStore().units[measure]` and the helpers below; nothing
// branches on a group.

export const MEASURES = Object.freeze(['temp', 'wind', 'precip', 'distance', 'pressure', 'tide'])
export const OPTIONS = Object.freeze({
  temp: ['c', 'f'],
  wind: ['kmh', 'mph', 'ms', 'kn'],
  precip: ['mm', 'in'],
  distance: ['km', 'mi'],
  pressure: ['hpa', 'inhg', 'kpa', 'mmhg'],
  tide: ['m', 'ft']
})
// the order of the group control
export const SYSTEM_KEYS = Object.freeze(['metric', 'us', 'uk', 'custom'])
export const SYSTEMS = Object.freeze({
  metric: Object.freeze({
    temp: 'c',
    wind: 'kmh',
    precip: 'mm',
    distance: 'km',
    pressure: 'hpa',
    tide: 'm'
  }),
  us: Object.freeze({
    temp: 'f',
    wind: 'mph',
    precip: 'in',
    distance: 'mi',
    pressure: 'inhg',
    tide: 'ft'
  }),
  uk: Object.freeze({
    temp: 'c',
    wind: 'mph',
    precip: 'mm',
    distance: 'mi',
    pressure: 'hpa',
    tide: 'm'
  })
})

/** The six codes in use for a store state. */
export const unitsOf = ({ system, custom } = {}) =>
  system === 'custom' && custom ? custom : SYSTEMS[system] || SYSTEMS.metric

// ── First visit ─────────────────────────────────────────────────────────────────────────
// Tidy picks a group from the network's country once, saves it, and never looks again
// (SPEC §3). Countries whose habits don't match a group start on a ready-made Custom mix.
const US_UNITS = [
  'US',
  'PR',
  'GU',
  'VI',
  'AS',
  'MP',
  'UM',
  'BS',
  'BZ',
  'KY',
  'PW',
  'FM',
  'MH',
  'LR'
]
const UK_UNITS = ['GB', 'IM', 'JE', 'GG']
const MS = { wind: 'ms' }
const MS_MMHG = { wind: 'ms', pressure: 'mmhg' }
const LOCAL_MIX = {
  // Environment Canada
  CA: { pressure: 'kpa' },
  // yr.no, SMHI, FMI, DMI, JMA, KMA
  ...Object.fromEntries(
    ['NO', 'SE', 'FI', 'DK', 'IS', 'FO', 'GL', 'EE', 'LV', 'LT', 'JP', 'KR', 'CN', 'TW', 'MN'].map(
      (c) => [c, MS]
    )
  ),
  // Yandex Weather
  ...Object.fromEntries(
    ['RU', 'BY', 'UA', 'KZ', 'KG', 'UZ', 'TJ', 'TM', 'MD'].map((c) => [c, MS_MMHG])
  )
}

export const isCountry = (code) => typeof code === 'string' && /^[A-Z]{2}$/.test(code)

export function firstPick(country) {
  if (US_UNITS.includes(country)) return { system: 'us', custom: null }
  if (UK_UNITS.includes(country)) return { system: 'uk', custom: null }
  if (LOCAL_MIX[country])
    return { system: 'custom', custom: { ...SYSTEMS.metric, ...LOCAL_MIX[country] } }
  return { system: 'metric', custom: null }
}

// ── Cookie ──────────────────────────────────────────────────────────────────────────────
// tidy-units=<system>[|<temp>.<wind>.<precip>.<distance>.<pressure>.<tide>][@<country>]
export const UNITS_COOKIE_KEY = 'tidy-units'

function parseMix(value) {
  const parts = String(value ?? '').split('.')
  if (parts.length !== MEASURES.length) return null
  if (!MEASURES.every((m, i) => OPTIONS[m].includes(parts[i]))) return null
  return Object.fromEntries(MEASURES.map((m, i) => [m, parts[i]]))
}

/** `{ system, custom, setFor }`, or null when the cookie is missing or unusable. */
export function parseUnitsCookie(value) {
  if (typeof value !== 'string' || !value) return null
  const [body, country] = value.split('@')
  const [system, mix] = body.split('|')
  if (!SYSTEM_KEYS.includes(system)) return null
  const custom = parseMix(mix)
  if (system === 'custom' && !custom) return null
  return { system, custom, setFor: isCountry(country) ? country : null }
}

export function formatUnitsCookie({ system, custom, setFor }) {
  const mix = custom ? `|${MEASURES.map((m) => custom[m]).join('.')}` : ''
  return `${system}${mix}${isCountry(setFor) ? `@${setFor}` : ''}`
}

/**
 * What the first paint starts from. A usable cookie wins and `readCountry` is never
 * called; without one, the country it returns (or Metric) is picked and `write` is the
 * cookie to save.
 */
export function initialUnits(cookie, readCountry = () => null) {
  const saved = parseUnitsCookie(cookie)
  if (saved) return { state: saved, write: null }
  const country = readCountry()
  const code = isCountry(country) ? country : null
  const state = { ...firstPick(code), setFor: code }
  return { state, write: formatUnitsCookie(state) }
}

// ── Conversions ─────────────────────────────────────────────────────────────────────────
// The API sends most fields in both systems; the rest convert here, once.
export const KM_PER_MILE = 1.609344
export const FEET_PER_METRE = 3.28084
const KPH_PER_MS = 3.6
const KPH_PER_KNOT = 1.852
const INHG_PER_MB = 0.02953
const MMHG_PER_MB = 0.750062

export const toTemp = (c, f, unit) => (unit === 'f' ? f ?? (c * 9) / 5 + 32 : c)

export function toWind(kph, mph, unit) {
  if (kph == null) return kph
  if (unit === 'mph') return mph ?? kph / KM_PER_MILE
  if (unit === 'ms') return kph / KPH_PER_MS
  if (unit === 'kn') return kph / KPH_PER_KNOT
  return kph
}

export const toPrecip = (mm, inches, unit) => (unit === 'in' ? inches ?? mm / 25.4 : mm)

/** Visibility and the like: the API's own miles when it sends them. */
export const toDistance = (km, miles, unit) => (unit === 'mi' ? miles ?? km / KM_PER_MILE : km)

/** A distance computed in km (tide stations, Sun & Moon). */
export const kmTo = (km, unit) => toDistance(km, null, unit)

export function toPressure(mb, inches, unit) {
  if (mb == null) return mb
  if (unit === 'inhg') return inches ?? mb * INHG_PER_MB
  if (unit === 'kpa') return mb / 10
  if (unit === 'mmhg') return mb * MMHG_PER_MB
  return mb
}

export const toTide = (metres, unit) => (unit === 'ft' ? metres * FEET_PER_METRE : metres)

/** A pressure difference in mb, in another pressure unit (no offset, so it scales). */
export const pressureDelta = (mb, unit) => toPressure(mb, null, unit)

// ── Rounding (SPEC §5) ──────────────────────────────────────────────────────────────────
/** Fraction digits `{ min, max }` a value shows with. */
export function digits(measure, unit, value) {
  const fixed = (n) => ({ min: n, max: n })
  switch (measure) {
    case 'precip':
      if (!value) return fixed(0)
      if (unit === 'in') return fixed(2)
      return fixed(Math.abs(value) < 10 ? 1 : 0)
    case 'distance':
      return Math.abs(value) < 10 ? { min: 0, max: 1 } : fixed(0)
    case 'pressure':
      return fixed(unit === 'inhg' ? 2 : unit === 'kpa' ? 1 : 0)
    case 'tide':
      return fixed(unit === 'ft' ? 1 : 2)
    default:
      return fixed(0)
  }
}

/** The value as it is shown, as a number. */
export function roundUnit(measure, unit, value) {
  if (value == null || Number.isNaN(value)) return value
  const p = 10 ** digits(measure, unit, value).max
  return Math.round(value * p) / p
}

/** The value as it is shown, in the locale's digits, without the unit. */
export function formatUnit(measure, unit, value, tag = currentIntlTag()) {
  if (value == null || Number.isNaN(value)) return ''
  const { min, max } = digits(measure, unit, value)
  return new Intl.NumberFormat(tag, {
    useGrouping: false,
    minimumFractionDigits: min,
    maximumFractionDigits: max
  }).format(roundUnit(measure, unit, value))
}

// Constants that move with their own measure.
export const PRESSURE_AVERAGE = Object.freeze({ hpa: 1013, inhg: 29.92, kpa: 101.3, mmhg: 760 })
export const WIND_AXIS_STEP = Object.freeze({ kmh: 10, mph: 5, ms: 2, kn: 5 })
// the dew points the explanation names: 16° and 21° C
export const dewPointGuide = (unit) =>
  unit === 'f' ? { comfortable: 61, muggy: 70 } : { comfortable: 16, muggy: 21 }

// ── Labels ──────────────────────────────────────────────────────────────────────────────
/** "km/h", "°C": the short label after a value. */
export const shortKey = (code) => `units.short.${code}`
/** "kilometres per hour": accessible names, and the fallback before data loads. */
export const nameKey = (code) => `units.name.${code}`
/** The label on a unit's segment: as short, except knots is spelled out. */
export const segmentKey = (code) => (code === 'kn' ? 'units.segment.kn' : shortKey(code))
