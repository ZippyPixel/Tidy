// Blocked-location guidance, the pure part (design/location-permission SPEC §2, §7).
// No browser APIs here: composables/useGeoPermission reads the permission, stores/location
// acts on what these return, and the components only render.

/** what a GeolocationPositionError (or our own "unsupported" error) means for the user */
export function errorKind(error) {
  if (error?.message === 'errors.geolocationUnsupported') return 'unsupported'
  if (error?.code === 1) return 'denied' // also browsers without the Permissions API, and http
  if (error?.code === 2) return 'unavailable'
  if (error?.code === 3) return 'timeout'
  return 'unavailable'
}

/**
 * The Precise location row's one-line subtitle (SPEC §2, first match wins), plus whether
 * the lock shows and whether a spinner leads the text.
 * `guidePhase` is the open guidance's phase, or null when it is closed.
 */
export function subtitleFor({ precise, guidePhase = null, permission = null, wasDenied = false }) {
  if (precise) return { key: 'location.sub.on', lock: false, spinner: false }
  if (guidePhase && guidePhase !== 'success')
    return { key: 'location.sub.waiting', lock: true, spinner: true }
  if (permission === 'denied') return { key: 'location.sub.blocked', lock: true, spinner: false }
  if (permission === 'prompt' && wasDenied)
    return { key: 'location.sub.ask', lock: false, spinner: false }
  return { key: 'location.sub.approx', lock: false, spinner: false }
}

/**
 * What to do when the permission changes from `prev` to `next` (prev is null on the first
 * read of a visit):
 *   success     the guidance is open: show its success view and turn precise on
 *   turnOn      allowed later, after the guidance closed, while the user still wants it
 *   promptNow   reset to "ask" while the guidance is open: close it, let the browser ask
 *   rememberAsk reset to "ask" with the guidance closed: the row says the next tap asks
 *   turnOff     blocked while precise was on
 *   none
 */
export function onPermissionChange(
  prev,
  next,
  { guideOpen = false, wantsPrecise = false, precise = false } = {}
) {
  if (next === prev) return 'none'
  if (next === 'denied') return precise ? 'turnOff' : 'none'
  if (next === 'granted') {
    if (precise) return 'none'
    if (guideOpen) return 'success'
    return wantsPrecise ? 'turnOn' : 'none'
  }
  if (next === 'prompt' && prev === 'denied') return guideOpen ? 'promptNow' : 'rememberAsk'
  return 'none'
}

/**
 * Which browser's steps to show, from the user agent. Never used for logic. Every iOS
 * browser is WebKit, but Chrome and Firefox on iOS (CriOS / FxiOS / EdgiOS) have their own
 * menus, so they get the generic steps. `touchMac` = an iPad asking for the desktop site.
 */
export function detectBrowser(ua = '', touchMac = false) {
  const s = String(ua)
  const ios = /iPhone|iPad|iPod/.test(s) || (touchMac && /Macintosh/.test(s))
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(s) ? 'other' : 'safari-ios'
  if (/Android/.test(s)) {
    return /Chrome\//.test(s) && !/EdgA|SamsungBrowser|OPR|Firefox|YaBrowser|UCBrowser/.test(s)
      ? 'chrome-android'
      : 'other'
  }
  if (/Edg\//.test(s)) return 'edge'
  if (/Firefox\//.test(s)) return 'firefox'
  if (/Chrome\//.test(s)) return /OPR\/|YaBrowser/.test(s) ? 'other' : 'chrome'
  if (/Safari\//.test(s) && /Version\//.test(s)) return 'safari-mac'
  return 'other'
}

const STEPS = {
  chrome: ['location.steps.desktop.1', 'location.steps.chrome.2'],
  edge: ['location.steps.desktop.1', 'location.steps.edge.2'],
  firefox: ['location.steps.desktop.1', 'location.steps.firefox.2'],
  'safari-mac': ['location.steps.safariMac.1', 'location.steps.safariMac.2'],
  'chrome-android': [
    'location.steps.chromeAndroid.1',
    'location.steps.chromeAndroid.2',
    'location.steps.chromeAndroid.3'
  ],
  'safari-ios': [
    'location.steps.safariIos.1',
    'location.steps.safariIos.2',
    'location.steps.safariIos.3'
  ],
  other: ['location.steps.other.1', 'location.steps.other.2', 'location.steps.other.3']
}

const CHIPS = {
  'chrome-android': 'location.browser.chromeAndroid',
  'safari-ios': 'location.browser.safariIos'
}

/** { steps: key[], note: key | null, chip: key } for a detectBrowser() result */
export function guideFor(browser) {
  const known = STEPS[browser] ? browser : 'other'
  return {
    steps: STEPS[known],
    note: known === 'safari-ios' ? 'location.steps.safariIos.note' : null,
    chip: CHIPS[known] || 'location.browser.other'
  }
}

/** "Turn **Location** on." → [{ text: 'Turn ', bold: false }, { text: 'Location', bold: true }, …] */
export function boldParts(text) {
  return String(text ?? '')
    .split(/\*\*(.+?)\*\*/)
    .map((part, i) => ({ text: part, bold: i % 2 === 1 }))
    .filter((part) => part.text !== '')
}
