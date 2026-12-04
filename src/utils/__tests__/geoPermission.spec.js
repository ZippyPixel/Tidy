import { describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en.json'
import bn from '@/i18n/locales/bn.json'
import {
  boldParts,
  detectBrowser,
  errorKind,
  guideFor,
  onPermissionChange,
  subtitleFor
} from '@/utils/geoPermission'

const get = (obj, key) => key.split('.').reduce((o, k) => o?.[k], obj)

describe('errorKind', () => {
  it('maps GeolocationPositionError codes', () => {
    expect(errorKind({ code: 1 })).toBe('denied')
    expect(errorKind({ code: 2 })).toBe('unavailable')
    expect(errorKind({ code: 3 })).toBe('timeout')
  })
  it('knows a browser without geolocation', () => {
    expect(errorKind(new Error('errors.geolocationUnsupported'))).toBe('unsupported')
  })
  it('treats anything else as unavailable', () => {
    expect(errorKind(undefined)).toBe('unavailable')
    expect(errorKind(new Error('boom'))).toBe('unavailable')
  })
})

describe('subtitleFor (SPEC §2, first match wins)', () => {
  it('on wins over everything', () => {
    expect(subtitleFor({ precise: true, guidePhase: 'waiting', permission: 'denied' })).toEqual({
      key: 'location.sub.on',
      lock: false,
      spinner: false
    })
  })
  it('waiting while the guidance is open, with a lock and a spinner', () => {
    for (const phase of ['waiting', 'checking', 'still']) {
      expect(subtitleFor({ precise: false, guidePhase: phase, permission: 'denied' })).toEqual({
        key: 'location.sub.waiting',
        lock: true,
        spinner: true
      })
    }
  })
  it('the success view no longer counts as waiting', () => {
    expect(subtitleFor({ precise: false, guidePhase: 'success', permission: 'granted' }).key).toBe(
      'location.sub.approx'
    )
  })
  it('blocked, with a lock', () => {
    expect(subtitleFor({ precise: false, permission: 'denied' })).toEqual({
      key: 'location.sub.blocked',
      lock: true,
      spinner: false
    })
  })
  it('"ask" only when it was blocked before', () => {
    expect(subtitleFor({ precise: false, permission: 'prompt', wasDenied: true }).key).toBe(
      'location.sub.ask'
    )
    expect(subtitleFor({ precise: false, permission: 'prompt', wasDenied: false }).key).toBe(
      'location.sub.approx'
    )
  })
  it('approximate otherwise, including an unknown permission', () => {
    expect(subtitleFor({ precise: false }).key).toBe('location.sub.approx')
    expect(subtitleFor({ precise: false, permission: 'granted' }).key).toBe('location.sub.approx')
  })
})

describe('onPermissionChange', () => {
  it('blocked while on turns it off; otherwise nothing', () => {
    expect(onPermissionChange('granted', 'denied', { precise: true })).toBe('turnOff')
    expect(onPermissionChange('prompt', 'denied', { precise: false })).toBe('none')
  })
  it('allowed while the guidance is open: success', () => {
    expect(onPermissionChange('denied', 'granted', { guideOpen: true })).toBe('success')
  })
  it('allowed after the guidance closed, still wanted: turn on', () => {
    expect(onPermissionChange('denied', 'granted', { wantsPrecise: true })).toBe('turnOn')
  })
  it('allowed on a reload while still wanted (first read of the visit)', () => {
    expect(onPermissionChange(null, 'granted', { wantsPrecise: true })).toBe('turnOn')
  })
  it('allowed but never asked for, or already on: nothing', () => {
    expect(onPermissionChange('denied', 'granted', {})).toBe('none')
    expect(onPermissionChange('denied', 'granted', { precise: true, guideOpen: true })).toBe('none')
  })
  it('reset to "ask": prompt now when open, remember it when closed', () => {
    expect(onPermissionChange('denied', 'prompt', { guideOpen: true })).toBe('promptNow')
    expect(onPermissionChange('denied', 'prompt', {})).toBe('rememberAsk')
    expect(onPermissionChange(null, 'prompt', {})).toBe('none')
  })
  it('no change: nothing', () => {
    expect(onPermissionChange('denied', 'denied', { precise: true })).toBe('none')
  })
})

describe('detectBrowser', () => {
  const UA = {
    chromeMac:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    chromeWin:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
    firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
    safariMac:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
    opera:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0',
    chromeAndroid:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    samsung:
      'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
    firefoxAndroid: 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
    safariIos:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    chromeIos:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
    firefoxIos:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15'
  }

  it.each([
    ['chromeMac', 'chrome'],
    ['chromeWin', 'chrome'],
    ['edge', 'edge'],
    ['firefox', 'firefox'],
    ['safariMac', 'safari-mac'],
    ['opera', 'other'],
    ['chromeAndroid', 'chrome-android'],
    ['samsung', 'other'],
    ['firefoxAndroid', 'other'],
    ['safariIos', 'safari-ios'],
    ['chromeIos', 'other'],
    ['firefoxIos', 'other']
  ])('%s → %s', (name, expected) => {
    expect(detectBrowser(UA[name])).toBe(expected)
  })

  it('an iPad asking for the desktop site is Safari on iOS', () => {
    expect(detectBrowser(UA.safariMac, true)).toBe('safari-ios')
  })

  it('unknown or empty is other', () => {
    expect(detectBrowser('')).toBe('other')
    expect(detectBrowser(undefined)).toBe('other')
  })
})

describe('guideFor', () => {
  it('desktop browsers have two steps, phones three', () => {
    expect(guideFor('chrome').steps).toEqual([
      'location.steps.desktop.1',
      'location.steps.chrome.2'
    ])
    expect(guideFor('safari-mac').steps).toHaveLength(2)
    expect(guideFor('chrome-android').steps).toHaveLength(3)
  })
  it('only Safari on iOS has the system-wide note', () => {
    expect(guideFor('safari-ios').note).toBe('location.steps.safariIos.note')
    expect(guideFor('chrome-android').note).toBeNull()
  })
  it('names the phone browsers, and anything else is "your browser"', () => {
    expect(guideFor('chrome-android').chip).toBe('location.browser.chromeAndroid')
    expect(guideFor('safari-ios').chip).toBe('location.browser.safariIos')
    expect(guideFor('firefox').chip).toBe('location.browser.other')
    expect(guideFor('nonsense')).toEqual(guideFor('other'))
  })
  it('every key it can return exists in both locales', () => {
    const browsers = [
      'chrome',
      'edge',
      'firefox',
      'safari-mac',
      'chrome-android',
      'safari-ios',
      'other'
    ]
    const keys = browsers.flatMap((b) => {
      const g = guideFor(b)
      return [...g.steps, g.chip, g.note].filter(Boolean)
    })
    for (const key of keys) {
      expect(get(en, key), key).toBeTypeOf('string')
      expect(get(bn, key), key).toBeTypeOf('string')
    }
  })
  it('every subtitle key exists in both locales', () => {
    for (const k of ['on', 'waiting', 'blocked', 'ask', 'approx']) {
      expect(get(en, `location.sub.${k}`)).toBeTypeOf('string')
      expect(get(bn, `location.sub.${k}`)).toBeTypeOf('string')
    }
  })
})

describe('boldParts', () => {
  it('splits **bold** runs', () => {
    expect(boldParts('Turn **Location** on.')).toEqual([
      { text: 'Turn ', bold: false },
      { text: 'Location', bold: true },
      { text: ' on.', bold: false }
    ])
  })
  it('handles several runs and a leading one', () => {
    expect(boldParts('**Safari** › **Settings for tidy.app**')).toEqual([
      { text: 'Safari', bold: true },
      { text: ' › ', bold: false },
      { text: 'Settings for tidy.app', bold: true }
    ])
  })
  it('plain text and empty input', () => {
    expect(boldParts('Plain')).toEqual([{ text: 'Plain', bold: false }])
    expect(boldParts(undefined)).toEqual([])
  })
})
