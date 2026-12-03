import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import SettingsPanel from '@/components/layout/SettingsPanel.vue'
import { activeI18n } from '@/i18n'
import useLocationStore from '@/stores/location'
import useWeatherStore from '@/stores/weather'
import fixture from '@/utils/__tests__/fixtures/weatherapi-forecast.json'

const i18n = activeI18n()
const IP = { lat: 51.5074, lon: -0.1278, source: 'ip' }

let wrapper
let pinia

// `allow`: true (a position), false (code 1, blocked) or an error code (2 no fix, 3 timeout).
// `status` is the Permissions API object: change(state) is the browser's site settings.
function stubGeo({ allow = true, permission = 'prompt', position = [40.71284, -74.00601] } = {}) {
  const geolocation = {
    getCurrentPosition: vi.fn((ok, fail) => {
      if (allow === true) ok({ coords: { latitude: position[0], longitude: position[1] } })
      else fail({ code: allow === false ? 1 : allow, message: 'failed' })
    })
  }
  const status = {
    state: permission,
    onchange: null,
    change(state) {
      this.state = state
      return this.onchange?.()
    }
  }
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

function mountPanel(initial = {}) {
  const location = useLocationStore(pinia)
  location.setInitial({ fallback: IP, ...initial })
  wrapper = mount(SettingsPanel, { global: { plugins: [pinia, i18n] } })
  return location
}

const switchState = () => wrapper.find('[data-precise-switch]').attributes('data-state')

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  clearCookies()
  globalThis.$fetch = vi.fn(async () => fixture)
})

afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Settings → Precise location', () => {
  it('is off by default and labelled', () => {
    mountPanel()
    expect(wrapper.text()).toContain('Precise location')
    expect(switchState()).toBe('unchecked')
  })

  it('on: asks for the position, loads it and saves it rounded to 2 decimals', async () => {
    const { geolocation } = stubGeo()
    const location = mountPanel()
    await wrapper.find('[data-precise-row]').trigger('click')
    await flushPromises()
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(location.precise).toBe(true)
    expect(switchState()).toBe('checked')
    expect(forecastQueries()).toEqual(['40.71284,-74.00601'])
    expect(cookies()['tidy-precise']).toBe('1')
    expect(decodeURIComponent(cookies()['tidy-coords'])).toBe('40.71,-74.01')
    expect(wrapper.find('[data-precise-error]').exists()).toBe(false)
  })

  it('denied: switches back off and says how to unblock it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    stubGeo({ allow: false })
    const location = mountPanel()
    await wrapper.find('[data-precise-row]').trigger('click')
    await flushPromises()
    expect(location.precise).toBe(false)
    expect(switchState()).toBe('unchecked')
    expect(wrapper.find('[data-precise-error]').text()).toContain('Location is blocked for Tidy')
    expect(cookies()['tidy-precise']).toBe('0')
    expect(cookies()['tidy-coords']).toBeUndefined()
    expect(forecastQueries()).toEqual([])
  })

  it('asks with a 10 s timeout and reuses a position up to a minute old', async () => {
    const { geolocation } = stubGeo()
    mountPanel()
    await wrapper.find('[data-precise-row]').trigger('click')
    await flushPromises()
    expect(geolocation.getCurrentPosition.mock.calls[0][2]).toEqual({
      timeout: 10000,
      maximumAge: 60000
    })
  })

  it.each([
    [2, "Couldn't find your location"],
    [3, 'Finding your location took too long']
  ])('error code %i has its own message', async (code, text) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    stubGeo({ allow: code })
    const location = mountPanel()
    await wrapper.find('[data-precise-row]').trigger('click')
    await flushPromises()
    expect(location.precise).toBe(false)
    expect(location.waitingForAllow).toBe(false)
    expect(wrapper.find('[data-precise-error]').text()).toContain(text)
  })

  it('off: forgets the saved position and goes back to the IP place', async () => {
    const { geolocation } = stubGeo()
    document.cookie = 'tidy-precise=1; path=/'
    document.cookie = 'tidy-coords=40.71%2C-74.01; path=/'
    const location = mountPanel({ precise: true, saved: { lat: 40.71, lon: -74.01 } })
    expect(switchState()).toBe('checked')
    await wrapper.find('[data-precise-row]').trigger('click')
    await flushPromises()
    expect(location.precise).toBe(false)
    expect(location.saved).toBeNull()
    expect(switchState()).toBe('unchecked')
    expect(cookies()['tidy-precise']).toBe('0')
    expect(cookies()['tidy-coords']).toBeUndefined()
    expect(forecastQueries()).toEqual(['51.5074,-0.1278'])
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
  })
})

describe('Settings → Precise location when location is blocked in the browser', () => {
  async function blocked() {
    const geo = stubGeo({ permission: 'denied' })
    const location = mountPanel()
    await flushPromises() // the panel reads the permission on mount
    return { location, ...geo }
  }

  it('says so before the tap (reading the permission never prompts)', async () => {
    const { geolocation } = await blocked()
    expect(wrapper.find('[data-precise-hint]').text()).toBe('Blocked in your browser')
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('a tap explains how to unblock instead of calling geolocation', async () => {
    const { location, geolocation } = await blocked()
    await wrapper.find('[data-precise-row]').trigger('click')
    await flushPromises()
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
    expect(switchState()).toBe('unchecked')
    expect(wrapper.find('[data-precise-error]').text()).toContain("browser's site settings")
    expect(location.waitingForAllow).toBe(true)
  })

  it('allowed in site settings after the tap: turns on by itself, with no prompt', async () => {
    const { location, geolocation, status } = await blocked()
    await wrapper.find('[data-precise-row]').trigger('click')
    await flushPromises()
    await status.change('granted')
    await flushPromises()
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(location.precise).toBe(true)
    expect(switchState()).toBe('checked')
    expect(wrapper.find('[data-precise-error]').exists()).toBe(false)
    expect(forecastQueries()).toEqual(['40.71284,-74.00601'])
  })

  it('allowed without a tap first: clears the hint but does not turn on', async () => {
    const { location, geolocation, status } = await blocked()
    await status.change('granted')
    await flushPromises()
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
    expect(location.precise).toBe(false)
    expect(wrapper.find('[data-precise-hint]').text()).toBe('Approximate, from your network')
  })

  it('reset to "ask": says the next tap will ask, and the next tap prompts', async () => {
    const { location, geolocation, status } = await blocked()
    await wrapper.find('[data-precise-row]').trigger('click')
    await flushPromises()
    await status.change('prompt')
    await flushPromises()
    expect(wrapper.find('[data-precise-error]').exists()).toBe(false)
    expect(wrapper.find('[data-precise-hint]').text()).toBe(
      'Location can be asked for again. Tap to turn it on.'
    )
    await wrapper.find('[data-precise-row]').trigger('click')
    await flushPromises()
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(location.precise).toBe(true)
  })

  it('blocked during the visit while on: turns off and falls back', async () => {
    const { status } = stubGeo({ permission: 'granted' })
    const location = mountPanel({ precise: true, saved: { lat: 40.71, lon: -74.01 } })
    await flushPromises()
    await status.change('denied')
    await flushPromises()
    expect(location.precise).toBe(false)
    expect(switchState()).toBe('unchecked')
    expect(forecastQueries()).toEqual(['51.5074,-0.1278'])
  })
})

describe('a later visit with Precise location on (app.vue → checkPermission)', () => {
  const saved = { lat: 40.71, lon: -74.01 }

  async function visit(permission, position) {
    const geo = stubGeo({ permission, position })
    const location = mountPanel({ precise: true, saved, source: 'precise' })
    // the server rendered the saved place
    await useWeatherStore(pinia).getWeatherByCoords(saved.lat, saved.lon)
    globalThis.$fetch.mockClear()
    await location.checkPermission()
    await flushPromises()
    return { location, ...geo }
  }

  it('revoked (denied): turns the toggle off and falls back, without prompting', async () => {
    const { location, geolocation } = await visit('denied')
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
    expect(location.precise).toBe(false)
    expect(switchState()).toBe('unchecked')
    expect(forecastQueries()).toEqual(['51.5074,-0.1278'])
  })

  it('granted: refreshes the position silently', async () => {
    const { location, geolocation } = await visit('granted', [40.75, -73.99])
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(location.precise).toBe(true)
    expect(location.saved).toEqual({ lat: 40.75, lon: -73.99 })
    expect(decodeURIComponent(cookies()['tidy-coords'])).toBe('40.75,-73.99')
    expect(forecastQueries()).toEqual(['40.75,-73.99'])
  })

  it('granted but not moved: no refetch', async () => {
    await visit('granted', [40.7101, -74.0099])
    expect(forecastQueries()).toEqual([])
  })

  it('prompt: never asks on load and keeps the saved place', async () => {
    const { location, geolocation } = await visit('prompt')
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
    expect(location.precise).toBe(true)
    expect(forecastQueries()).toEqual([])
  })

  it('only reads the permission when Precise location is off', async () => {
    const { permissions, geolocation } = stubGeo({ permission: 'granted' })
    const location = mountPanel()
    await location.checkPermission()
    // read once (panel mount and app.vue share it); reading never prompts
    expect(permissions.query).toHaveBeenCalledTimes(1)
    expect(location.permission).toBe('granted')
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
    expect(forecastQueries()).toEqual([])
  })
})

describe('the header locate button with Precise location on', () => {
  it('updates the saved position', async () => {
    stubGeo({ position: [23.78, 90.36] })
    const location = mountPanel({ precise: true, saved: { lat: 40.71, lon: -74.01 } })
    await useWeatherStore(pinia).detectUserLocation()
    expect(location.saved).toEqual({ lat: 23.78, lon: 90.36 })
  })

  it('saves nothing when it is off', async () => {
    stubGeo({ position: [23.78, 90.36] })
    const location = mountPanel()
    await useWeatherStore(pinia).detectUserLocation()
    expect(location.saved).toBeNull()
    expect(cookies()['tidy-coords']).toBeUndefined()
  })
})

describe('the header locate button without location permission', () => {
  it('shows the IP place instead', async () => {
    stubGeo({ allow: false })
    mountPanel()
    const weather = useWeatherStore(pinia)
    await weather.detectUserLocation()
    expect(forecastQueries()).toEqual(['51.5074,-0.1278'])
    expect(weather.locationError).toBe('errors.locationBlocked')
    expect(weather.locating).toBe(false)
  })

  it('does not refetch when the IP place is already on screen', async () => {
    stubGeo({ allow: false })
    mountPanel()
    const weather = useWeatherStore(pinia)
    await weather.getWeatherByCoords(IP.lat, IP.lon)
    globalThis.$fetch.mockClear()
    await weather.detectUserLocation()
    expect(forecastQueries()).toEqual([])
  })

  it('with Precise location on (revoked): turns it off and shows the IP place', async () => {
    stubGeo({ allow: false })
    const location = mountPanel({ precise: true, saved: { lat: 40.71, lon: -74.01 } })
    await useWeatherStore(pinia).detectUserLocation()
    expect(location.precise).toBe(false)
    expect(location.saved).toBeNull()
    expect(switchState()).toBe('unchecked')
    expect(forecastQueries()).toEqual(['51.5074,-0.1278'])
  })

  it('other failures (no fix, timeout) still fail without moving', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const geolocation = { getCurrentPosition: vi.fn((ok, fail) => fail({ code: 3 })) }
    vi.stubGlobal('navigator', { ...navigator, geolocation })
    mountPanel()
    await expect(useWeatherStore(pinia).detectUserLocation()).rejects.toEqual({ code: 3 })
    expect(forecastQueries()).toEqual([])
  })
})
