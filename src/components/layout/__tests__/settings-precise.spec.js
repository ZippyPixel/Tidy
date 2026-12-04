import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import SettingsPanel from '@/components/layout/SettingsPanel.vue'
import { activeI18n } from '@/i18n'
import useLocationStore, { SUCCESS_MS } from '@/stores/location'
import useWeatherStore from '@/stores/weather'
import fixture from '@/utils/__tests__/fixtures/weatherapi-forecast.json'

const i18n = activeI18n()
const IP = { lat: 51.5074, lon: -0.1278, source: 'ip' }

let wrapper
let pinia

// `allow`: true (a position), false (code 1, blocked) or an error code (2 no fix, 3 timeout).
// `status` is the Permissions API object; status.state is what a re-read returns.
function stubGeo({ allow = true, permission = 'prompt', position = [40.71284, -74.00601] } = {}) {
  const geolocation = {
    getCurrentPosition: vi.fn((ok, fail) => {
      if (allow === true) ok({ coords: { latitude: position[0], longitude: position[1] } })
      else fail({ code: allow === false ? 1 : allow, message: 'failed' })
    })
  }
  const status = { state: permission, onchange: null }
  const permissions = { query: vi.fn(async () => status) }
  vi.stubGlobal('navigator', { ...navigator, geolocation, permissions })
  return { geolocation, permissions, status }
}

const cookies = () =>
  Object.fromEntries(
    document.cookie
      .split('; ')
      .filter(Boolean)
      .map((c) => c.split('='))
  )

function clearCookies() {
  for (const name of Object.keys(cookies())) document.cookie = `${name}=; path=/; max-age=0`
}

const forecastQueries = () =>
  globalThis.$fetch.mock.calls.filter(([url]) => url === '/api/forecast').map(([, o]) => o.query.q)

/** mount the panel with the store seeded; `permission` is the first read of the visit */
async function mountPanel(initial = {}, permission) {
  const location = useLocationStore(pinia)
  location.setInitial({ fallback: IP, ...initial })
  if (permission !== undefined) await location.checkPermission(permission)
  wrapper = mount(SettingsPanel, { global: { plugins: [pinia, i18n] } })
  await flushPromises()
  return location
}

const row = () => wrapper.find('[data-precise-row]')
const switchState = () => wrapper.find('[data-precise-switch]').attributes('data-state')
const subtitle = () => wrapper.find('[data-precise-hint]').text()
const lockShown = () => wrapper.find('[data-precise-lock]').classes().includes('opacity-100')

async function tap() {
  await row().trigger('click')
  await flushPromises()
}

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  clearCookies()
  sessionStorage.clear()
  globalThis.$fetch = vi.fn(async () => fixture)
})

afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the Precise location row never changes size (SPEC §2)', () => {
  it('is a fixed 56px row with a one-line subtitle and a reserved lock slot, in every state', async () => {
    stubGeo({ permission: 'denied' })
    const location = await mountPanel({}, 'denied')
    const states = [
      () => location.$patch({ permission: 'prompt', wasDenied: false }), // approximate
      () => location.$patch({ permission: 'denied' }), // blocked
      () => location.openGuide('settings'), // waiting
      () => {
        location.closeGuide()
        location.$patch({ permission: 'prompt', wasDenied: true }) // ask
      },
      () => location.$patch({ precise: true }) // on
    ]
    for (const set of states) {
      set()
      await flushPromises()
      expect(row().classes()).toContain('h-14')
      expect(row().classes()).not.toContain('min-h-14')
      expect(wrapper.find('[data-precise-hint]').classes()).toContain('h-4')
      expect(wrapper.find('[data-precise-hint] .truncate').exists()).toBe(true)
      expect(wrapper.find('[data-precise-lock]').exists()).toBe(true)
      // the old red inline message is gone for good
      expect(wrapper.find('[data-precise-error]').exists()).toBe(false)
      expect(wrapper.find('.text-destructive').exists()).toBe(false)
    }
  })

  it('the switch is described by the subtitle', async () => {
    stubGeo()
    await mountPanel()
    const hintId = wrapper.find('[data-precise-hint]').attributes('id')
    expect(wrapper.find('[data-precise-switch]').attributes('aria-describedby')).toBe(hintId)
  })
})

describe('Settings → Precise location', () => {
  it('is off by default: approximate, no lock', async () => {
    stubGeo()
    await mountPanel()
    expect(wrapper.text()).toContain('Precise location')
    expect(subtitle()).toBe('Approximate, from your network')
    expect(switchState()).toBe('unchecked')
    expect(lockShown()).toBe(false)
  })

  it('on: asks for the position, loads it and saves it rounded to 2 decimals', async () => {
    const { geolocation } = stubGeo()
    const location = await mountPanel()
    await tap()
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(geolocation.getCurrentPosition.mock.calls[0][2]).toEqual({
      timeout: 10000,
      maximumAge: 60000
    })
    expect(location.precise).toBe(true)
    expect(switchState()).toBe('checked')
    expect(subtitle()).toBe("Using your device's location")
    expect(forecastQueries()).toEqual(['40.71284,-74.00601'])
    expect(cookies()['tidy-precise']).toBe('1')
    expect(decodeURIComponent(cookies()['tidy-coords'])).toBe('40.71,-74.01')
  })

  it('blocked at the prompt: back off, the row says blocked with a lock, no toast', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    stubGeo({ allow: false })
    const location = await mountPanel()
    await tap()
    expect(location.precise).toBe(false)
    expect(switchState()).toBe('unchecked')
    expect(subtitle()).toBe('Blocked in your browser')
    expect(lockShown()).toBe(true)
    expect(location.toast).toBeNull()
    expect(location.guide.open).toBe(false)
    expect(cookies()['tidy-precise']).toBe('0')
    expect(cookies()['tidy-coords']).toBeUndefined()
  })

  it.each([
    [2, 'location.toast.unavailable', 'location-off'],
    [3, 'location.toast.timeout', 'clock']
  ])('error code %i: a toast with Try again, the row unchanged', async (code, key, icon) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    stubGeo({ allow: code })
    const location = await mountPanel()
    await tap()
    expect(location.precise).toBe(false)
    expect(location.toast).toMatchObject({ key, icon, action: 'tryAgain', source: 'settings' })
    expect(subtitle()).toBe('Approximate, from your network')
  })

  it('off: forgets the saved position and goes back to the IP place', async () => {
    const { geolocation } = stubGeo()
    document.cookie = 'tidy-precise=1; path=/'
    document.cookie = 'tidy-coords=40.71%2C-74.01; path=/'
    const location = await mountPanel({ precise: true, saved: { lat: 40.71, lon: -74.01 } })
    await tap()
    expect(location.precise).toBe(false)
    expect(location.saved).toBeNull()
    expect(cookies()['tidy-precise']).toBe('0')
    expect(cookies()['tidy-coords']).toBeUndefined()
    expect(forecastQueries()).toEqual(['region:51.5074,-0.1278'])
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
  })
})

describe('when location is blocked in the browser', () => {
  async function blocked() {
    const geo = stubGeo({ permission: 'denied' })
    const location = await mountPanel({}, 'denied')
    return { location, ...geo }
  }

  it('says so before the tap, with the lock', async () => {
    const { geolocation } = await blocked()
    expect(subtitle()).toBe('Blocked in your browser')
    expect(lockShown()).toBe(true)
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('a tap opens the guidance and waits, without calling geolocation', async () => {
    const { location, geolocation } = await blocked()
    await tap()
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
    expect(location.guide).toEqual({ open: true, phase: 'waiting', source: 'settings' })
    expect(location.wantsPrecise).toBe(true)
    expect(switchState()).toBe('unchecked')
    expect(subtitle()).toBe('Waiting for permission…')
    expect(wrapper.find('[data-precise-hint] .motion-safe\\:animate-spin').exists()).toBe(true)
    expect(lockShown()).toBe(true)
  })

  it('allowed while the guidance is open: success, on, and it closes after 1.8 s', async () => {
    const { location, geolocation } = await blocked()
    await tap()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await location.applyPermission('granted')
    await flushPromises()
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(location.guide.phase).toBe('success')
    expect(location.precise).toBe(true)
    expect(switchState()).toBe('checked')
    vi.advanceTimersByTime(SUCCESS_MS)
    expect(location.guide.open).toBe(false)
  })

  it('allowed after "Got it": still turns on, with the "on" toast (remembered intent)', async () => {
    const { location } = await blocked()
    await tap()
    location.closeGuide()
    await location.applyPermission('granted')
    await flushPromises()
    expect(location.precise).toBe(true)
    expect(location.toast).toMatchObject({ key: 'location.toast.on', icon: 'check' })
  })

  it('allowed without ever tapping: clears the lock but does not turn on', async () => {
    const { location, geolocation } = await blocked()
    await location.applyPermission('granted')
    await flushPromises()
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
    expect(location.precise).toBe(false)
    expect(subtitle()).toBe('Approximate, from your network')
    expect(lockShown()).toBe(false)
  })

  it('reset to "ask" while the guidance is open: it closes and the browser asks', async () => {
    const { location, geolocation } = await blocked()
    await tap()
    await location.applyPermission('prompt')
    await flushPromises()
    expect(location.guide.open).toBe(false)
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(location.precise).toBe(true)
  })

  it('reset to "ask" with the guidance closed: the row says the next tap asks', async () => {
    const { location, geolocation } = await blocked()
    await location.applyPermission('prompt')
    await flushPromises()
    expect(subtitle()).toBe('Tap to turn it on. Your browser will ask.')
    expect(lockShown()).toBe(false)
    await tap()
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('"I\'ve allowed it" while still blocked: says so', async () => {
    const { location, geolocation } = await blocked()
    await tap()
    await location.confirmAllowed()
    expect(location.guide.phase).toBe('still')
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('"I\'ve allowed it" once allowed: success', async () => {
    const { location, status } = await blocked()
    await tap()
    status.state = 'granted'
    await location.confirmAllowed()
    await flushPromises()
    expect(location.guide.phase).toBe('success')
    expect(location.precise).toBe(true)
  })

  it('remembers the intent across a reload (Chrome asks for one after a change)', async () => {
    const { location } = await blocked()
    await tap()
    wrapper.unmount()
    // a new page: new pinia, the session survives
    pinia = createPinia()
    setActivePinia(pinia)
    stubGeo({ permission: 'granted' })
    const again = useLocationStore(pinia)
    again.setInitial({ fallback: IP })
    again.hydrateSession()
    expect(again.wantsPrecise).toBe(true)
    await again.checkPermission('granted')
    await flushPromises()
    expect(again.precise).toBe(true)
    expect(again.toast).toMatchObject({ key: 'location.toast.on' })
    expect(location).not.toBe(again)
  })
})

describe('a later visit with Precise location on (checkPermission, never prompts)', () => {
  const saved = { lat: 40.71, lon: -74.01 }

  async function visit(permission, position) {
    const geo = stubGeo({ permission, position })
    const location = useLocationStore(pinia)
    location.setInitial({ fallback: IP, precise: true, saved, source: 'precise' })
    // the server rendered the saved place
    await useWeatherStore(pinia).getWeatherByCoords(saved.lat, saved.lon)
    globalThis.$fetch.mockClear()
    await location.checkPermission(permission)
    await flushPromises()
    return { location, ...geo }
  }

  it('revoked (denied): turns it off and falls back, without prompting', async () => {
    const { location, geolocation } = await visit('denied')
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
    expect(location.precise).toBe(false)
    expect(forecastQueries()).toEqual(['region:51.5074,-0.1278'])
  })

  it('granted: refreshes the position silently', async () => {
    const { location, geolocation } = await visit('granted', [40.75, -73.99])
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(location.saved).toEqual({ lat: 40.75, lon: -73.99 })
    expect(forecastQueries()).toEqual(['40.75,-73.99'])
  })

  it('granted but not moved: no refetch', async () => {
    await visit('granted', [40.7101, -74.0099])
    expect(forecastQueries()).toEqual([])
  })

  it('prompt or unknown: never asks and keeps the saved place', async () => {
    for (const permission of ['prompt', null]) {
      const { location, geolocation } = await visit(permission)
      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
      expect(location.precise).toBe(true)
      expect(forecastQueries()).toEqual([])
    }
  })

  it('blocked during the visit while on: turns off and falls back', async () => {
    const { location } = await visit('granted', [40.71, -74.01])
    await location.applyPermission('denied')
    await flushPromises()
    expect(location.precise).toBe(false)
    expect(forecastQueries()).toEqual(['region:51.5074,-0.1278'])
  })
})

describe('the header locate button and the saved position', () => {
  it('updates it when Precise location is on', async () => {
    stubGeo({ position: [23.78, 90.36] })
    const location = await mountPanel({ precise: true, saved: { lat: 40.71, lon: -74.01 } })
    await useWeatherStore(pinia).detectUserLocation()
    expect(location.saved).toEqual({ lat: 23.78, lon: 90.36 })
  })

  it('saves nothing when it is off', async () => {
    stubGeo({ position: [23.78, 90.36] })
    const location = await mountPanel()
    await useWeatherStore(pinia).detectUserLocation()
    expect(location.saved).toBeNull()
    expect(cookies()['tidy-coords']).toBeUndefined()
  })
})

describe('the header locate button without location permission', () => {
  it('shows the IP place instead', async () => {
    stubGeo({ allow: false })
    await mountPanel()
    const weather = useWeatherStore(pinia)
    await weather.detectUserLocation()
    expect(forecastQueries()).toEqual(['region:51.5074,-0.1278'])
    expect(weather.locating).toBe(false)
  })

  it('does not refetch when the IP place is already on screen', async () => {
    stubGeo({ allow: false })
    await mountPanel()
    const weather = useWeatherStore(pinia)
    await weather.getWeatherForPlace(IP)
    globalThis.$fetch.mockClear()
    await weather.detectUserLocation()
    expect(forecastQueries()).toEqual([])
  })

  it('with Precise location on (revoked): turns it off and shows the IP place', async () => {
    stubGeo({ allow: false })
    const location = await mountPanel({ precise: true, saved: { lat: 40.71, lon: -74.01 } })
    await useWeatherStore(pinia).detectUserLocation()
    expect(location.precise).toBe(false)
    expect(forecastQueries()).toEqual(['region:51.5074,-0.1278'])
  })

  it('other failures (no fix, timeout) still fail without moving', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const geolocation = { getCurrentPosition: vi.fn((ok, fail) => fail({ code: 3 })) }
    vi.stubGlobal('navigator', { ...navigator, geolocation })
    await mountPanel()
    await expect(useWeatherStore(pinia).detectUserLocation()).rejects.toEqual({ code: 3 })
    expect(forecastQueries()).toEqual([])
  })
})
