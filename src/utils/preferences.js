export const THEME_COOKIE_KEY = 'tidy-theme'

// The page's --background (assets/style.css) as hex, for <meta name="theme-color">: the
// browser's own toolbar and status bar (Chrome and Samsung Internet on Android, Safari's
// tab bar, installed apps' title bars) take this colour, so they run straight into the
// header instead of sitting on top of it as a grey band. preferences.spec checks it
// still matches the tokens.
export const THEME_COLOR = { light: '#f6f7f9', dark: '#131416' }

/**
 * theme-color meta tags. A known theme gets one; with none yet (first visit, on the
 * server, which can't read prefers-color-scheme) the browser picks by media query.
 */
export function themeColorMeta(isDark) {
  if (isDark === true || isDark === false) {
    return [
      { key: 'theme-color', name: 'theme-color', content: THEME_COLOR[isDark ? 'dark' : 'light'] }
    ]
  }
  return [
    {
      key: 'theme-color',
      name: 'theme-color',
      media: '(prefers-color-scheme: light)',
      content: THEME_COLOR.light
    },
    {
      key: 'theme-color-dark',
      name: 'theme-color',
      media: '(prefers-color-scheme: dark)',
      content: THEME_COLOR.dark
    }
  ]
}

// one year
const MAX_AGE = 60 * 60 * 24 * 365

// Theme and locale live in cookies rather than localStorage so the server can read
// them and render the correct theme/language on the first paint — localStorage is
// invisible to SSR, which would mean a light-mode flash and an i18n hydration
// mismatch. Writes only ever happen client-side, from a user toggling a control.
export function writePreferenceCookie(name, value) {
  // guard on document rather than import.meta.client so this also behaves in plain
  // vitest/jsdom, where Nuxt's build-time constants do not exist
  if (typeof document === 'undefined') return
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${MAX_AGE}; SameSite=Lax`
}

// Sun & Moon prayer times: "<method key>|<hanafi|standard>", e.g. "karachi|hanafi"
export const PRAYER_COOKIE_KEY = 'tidy-prayer'

export function parsePrayerCookie(value, methodKeys) {
  const [method, asr] = String(value ?? '').split('|')
  const index = methodKeys.indexOf(method)
  return { method: index >= 0 ? index : 0, hanafi: asr !== 'standard' }
}

export const formatPrayerCookie = (methodKey, hanafi) =>
  `${methodKey}|${hanafi ? 'hanafi' : 'standard'}`

// What to wear: "<man|woman>|<feel -1..1>|<coverage 0|1>|<skirts 0|1>|<style>|<off ids, dot separated>",
// e.g. "man|0|0|1|everyday|jeans.cap". Cookies from before style and exclude read as everyday, all on.
export const WEAR_COOKIE_KEY = 'tidy-wear'
export const WEAR_STYLES = Object.freeze(['everyday', 'traditional', 'both'])
export const WEAR_DEFAULTS = Object.freeze({
  figure: 'man',
  feel: 0,
  coverage: false,
  skirts: true,
  style: 'everyday',
  exclude: Object.freeze([])
})

export function parseWearCookie(value) {
  const [figure, feel, coverage, skirts, style, off] = String(value ?? '').split('|')
  const f = Number(feel)
  return {
    figure: figure === 'woman' ? 'woman' : 'man',
    feel: f === -1 || f === 1 ? f : 0,
    coverage: coverage === '1',
    skirts: skirts !== '0',
    style: WEAR_STYLES.includes(style) ? style : 'everyday',
    exclude: (off || '').split('.').filter((id) => /^[a-z]+$/.test(id))
  }
}

export const formatWearCookie = ({ figure, feel, coverage, skirts, style, exclude }) =>
  `${figure}|${feel}|${coverage ? 1 : 0}|${skirts ? 1 : 0}|${style}|${(exclude || []).join('.')}`

// Settings › Units: the format and the parsing live with the unit model
export { UNITS_COOKIE_KEY, formatUnitsCookie, parseUnitsCookie } from '@/utils/units'
