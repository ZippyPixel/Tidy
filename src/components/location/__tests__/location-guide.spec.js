import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LocationGuide from '@/components/location/LocationGuide.vue'
import { activeI18n } from '@/i18n'
import useLocationStore from '@/stores/location'

const i18n = activeI18n()

const UA = {
  chrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  safariIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
}

let wrapper
let store

function stubEnv({ desktop, ua }) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: desktop,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {}
  }))
  vi.stubGlobal('navigator', { ...navigator, userAgent: ua, maxTouchPoints: 0 })
}

async function mountGuide({ desktop = true, ua = UA.chrome } = {}) {
  stubEnv({ desktop, ua })
  const pinia = createPinia()
  setActivePinia(pinia)
  store = useLocationStore(pinia)
  wrapper = mount(LocationGuide, { global: { plugins: [pinia, i18n] }, attachTo: document.body })
  await flushPromises()
}

async function openGuide(source = 'settings') {
  store.openGuide(source)
  await flushPromises()
}

const q = (selector) => document.body.querySelector(selector)

beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('desktop coach mark (SPEC §3)', () => {
  it('renders nothing while closed', async () => {
    await mountGuide()
    expect(q('[data-coach-mark]')).toBeNull()
  })

  it('opens as a non-modal dialog pinned top-left, with no arrow, title focused', async () => {
    await mountGuide()
    await openGuide()
    const callout = q('[data-coach-mark]')
    expect(callout.getAttribute('role')).toBe('dialog')
    expect(callout.getAttribute('aria-modal')).toBe('false')
    expect(callout.className).toContain('fixed')
    expect(callout.className).toContain('top-3')
    expect(callout.className).toContain('left-4')
    expect(callout.dataset.side).toBe('left')
    // no arrow: a page can't know where the browser draws its site button
    expect(callout.querySelector(':scope > svg')).toBeNull()
    expect(document.activeElement.textContent.trim()).toBe('Allow location for Tidy')
    // no scrim: nothing else is put over the page
    expect(document.body.querySelector('.bg-scrim\\/45')).toBeNull()
  })

  it('sits top-right when the steps go through the ⋮ menu', async () => {
    await mountGuide({
      ua: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 OPR/115.0'
    })
    await openGuide()
    const callout = q('[data-coach-mark]')
    expect(callout.dataset.side).toBe('right')
    expect(callout.className).toContain('right-4')
    expect(callout.className).not.toContain('left-4')
  })

  it("shows this browser's steps, with menu words in bold", async () => {
    await mountGuide()
    await openGuide()
    const steps = [...q('[data-location-steps]').querySelectorAll('li')].map((li) =>
      li.textContent.trim()
    )
    expect(steps).toEqual(['1Select the icon next to the address.', '2Turn Location on.'])
    expect(q('[data-location-steps] li > span:last-child .font-semibold').textContent).toBe(
      'Location'
    )
    expect(q('[data-browser-bar]').dataset.browser).toBe('chrome')
  })

  it('closes on Got it, on Esc, and on a click outside, but not on the Precise row', async () => {
    await mountGuide()
    await openGuide()
    q('[data-got-it]').click()
    await flushPromises()
    expect(store.guide.open).toBe(false)

    await openGuide()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(store.guide.open).toBe(false)

    const row = document.createElement('div')
    row.setAttribute('data-precise-row', '')
    document.body.appendChild(row)
    await openGuide()
    row.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(store.guide.open).toBe(true)

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(store.guide.open).toBe(false)
  })

  it('a click inside it keeps it open', async () => {
    await mountGuide()
    await openGuide()
    q('[data-location-steps]').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(store.guide.open).toBe(true)
  })

  it('success: the check, the title, and focus moves to it', async () => {
    await mountGuide()
    await openGuide()
    store.guide = { ...store.guide, phase: 'success' }
    await flushPromises()
    expect(q('[data-guide-success]').textContent).toContain('Precise location is on')
    expect(document.activeElement.textContent.trim()).toBe('Precise location is on')
  })

  it('gives focus back to what opened it', async () => {
    await mountGuide()
    const opener = document.createElement('button')
    opener.setAttribute('data-precise-switch', '')
    document.body.appendChild(opener)
    opener.focus()
    await openGuide()
    expect(document.activeElement).not.toBe(opener)
    q('[data-got-it]').click()
    await flushPromises()
    expect(document.activeElement).toBe(opener)
  })
})

describe('phone bottom sheet (SPEC §4)', () => {
  it('opens modal with a scrim, the browser named, and its illustration', async () => {
    await mountGuide({ desktop: false, ua: UA.chromeAndroid })
    await openGuide()
    const sheet = q('[data-guide-sheet]')
    expect(sheet).not.toBeNull()
    expect(sheet.getAttribute('role')).toBe('dialog')
    expect(q('[data-browser-chip]').textContent.trim()).toBe('Chrome on Android')
    expect(q('[data-browser-bar]').dataset.browser).toBe('chrome-android')
    expect(sheet.querySelectorAll('[data-location-steps] li')).toHaveLength(3)
    expect(q('[data-guide-note]')).toBeNull()
  })

  it('Safari on iPhone adds the system-wide note', async () => {
    await mountGuide({ desktop: false, ua: UA.safariIos })
    await openGuide()
    expect(q('[data-browser-chip]').textContent.trim()).toBe('Safari on iPhone')
    expect(q('[data-guide-note]').textContent).toContain('Safari Websites')
    expect(q('[data-guide-note] .font-semibold')).not.toBeNull()
  })

  it('"I\'ve allowed it" re-checks; still blocked says so', async () => {
    await mountGuide({ desktop: false, ua: UA.chromeAndroid })
    store.permission = 'denied'
    vi.stubGlobal('navigator', {
      ...navigator,
      permissions: { query: vi.fn(async () => ({ state: 'denied' })) }
    })
    await openGuide()
    q('[data-guide-allowed]').click()
    await flushPromises()
    expect(q('[data-guide-allowed]').textContent.trim()).toBe('Checking…')
    await new Promise((r) => setTimeout(r, 450))
    await flushPromises()
    expect(store.guide.phase).toBe('still')
    expect(q('[data-guide-still]').textContent).toContain('Still blocked')
  })

  it('"Not now" closes it', async () => {
    await mountGuide({ desktop: false, ua: UA.chromeAndroid })
    await openGuide()
    q('[data-guide-not-now]').click()
    await flushPromises()
    expect(store.guide.open).toBe(false)
  })

  it('success hides the buttons', async () => {
    await mountGuide({ desktop: false, ua: UA.chromeAndroid })
    await openGuide()
    store.guide = { ...store.guide, phase: 'success' }
    await flushPromises()
    expect(q('[data-guide-success]').textContent).toContain('Precise location is on')
    expect(q('[data-guide-allowed]')).toBeNull()
  })
})
