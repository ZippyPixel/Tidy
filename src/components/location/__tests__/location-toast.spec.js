import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LocationToast, { TOAST_MS, TOAST_RESUME_MS } from '@/components/location/LocationToast.vue'
import { activeI18n } from '@/i18n'
import useLocationStore from '@/stores/location'
import useWeatherStore from '@/stores/weather'

const i18n = activeI18n()

let wrapper
let store

async function mountToast() {
  const pinia = createPinia()
  setActivePinia(pinia)
  store = useLocationStore(pinia)
  wrapper = mount(LocationToast, { global: { plugins: [pinia, i18n] } })
  await flushPromises()
}

const toast = () => wrapper.find('[data-location-toast]')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})

afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('LocationToast (SPEC §5)', () => {
  it('is an always-present polite live region, empty until a toast arrives', async () => {
    await mountToast()
    expect(wrapper.attributes('role')).toBe('status')
    expect(wrapper.attributes('aria-live')).toBe('polite')
    expect(toast().exists()).toBe(false)
  })

  it('shows the message on the inverse surface, overlaid (fixed, never in flow)', async () => {
    await mountToast()
    store.showToast({
      key: 'location.toast.approx',
      icon: 'location-off',
      action: 'howToAllow',
      source: 'header'
    })
    await flushPromises()
    expect(wrapper.classes()).toContain('fixed')
    expect(toast().classes()).toContain('bg-inverse-surface')
    expect(toast().classes()).toContain('text-inverse-foreground')
    expect(toast().text()).toContain(
      'Showing your approximate location. Location is blocked for Tidy.'
    )
    expect(wrapper.find('[data-toast-action]').text()).toBe('How to allow')
    expect(wrapper.find('[data-toast-dismiss]').attributes('aria-label')).toBe('Dismiss')
  })

  it('hides itself after 7 s', async () => {
    await mountToast()
    store.showToast({ key: 'location.toast.on', icon: 'check' })
    await flushPromises()
    vi.advanceTimersByTime(TOAST_MS - 1)
    expect(store.toast).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(store.toast).toBeNull()
  })

  it('waits while hovered or focused, then 4 s more', async () => {
    await mountToast()
    store.showToast({ key: 'location.toast.on', icon: 'check' })
    await flushPromises()
    await toast().trigger('mouseenter')
    await toast().trigger('focusin')
    vi.advanceTimersByTime(TOAST_MS * 2)
    expect(store.toast).not.toBeNull()
    await toast().trigger('mouseleave')
    vi.advanceTimersByTime(TOAST_MS)
    expect(store.toast).not.toBeNull() // still focused
    await toast().trigger('focusout')
    vi.advanceTimersByTime(TOAST_RESUME_MS)
    expect(store.toast).toBeNull()
  })

  it('a new toast replaces the old one and restarts the clock', async () => {
    await mountToast()
    store.showToast({ key: 'location.toast.on', icon: 'check' })
    await flushPromises()
    vi.advanceTimersByTime(TOAST_MS - 100)
    store.showToast({
      key: 'location.toast.timeout',
      icon: 'clock',
      action: 'tryAgain',
      source: 'header'
    })
    await flushPromises()
    vi.advanceTimersByTime(200)
    expect(store.toast.key).toBe('location.toast.timeout')
    expect(wrapper.findAll('[data-location-toast]')).toHaveLength(1)
  })

  it('Dismiss closes it', async () => {
    await mountToast()
    store.showToast({ key: 'location.toast.on', icon: 'check' })
    await flushPromises()
    await wrapper.find('[data-toast-dismiss]').trigger('click')
    expect(store.toast).toBeNull()
  })

  it('How to allow opens the guidance for the header and closes the toast', async () => {
    await mountToast()
    store.showToast({
      key: 'location.toast.approx',
      icon: 'location-off',
      action: 'howToAllow',
      source: 'header'
    })
    await flushPromises()
    await wrapper.find('[data-toast-action]').trigger('click')
    await flushPromises()
    expect(store.toast).toBeNull()
    expect(store.guide).toEqual({ open: true, phase: 'waiting', source: 'header' })
  })

  it('Try again re-runs the header locate', async () => {
    await mountToast()
    const weather = useWeatherStore()
    weather.detectUserLocation = vi.fn(async () => {})
    store.showToast({
      key: 'location.toast.timeout',
      icon: 'clock',
      action: 'tryAgain',
      source: 'header'
    })
    await flushPromises()
    await wrapper.find('[data-toast-action]').trigger('click')
    await flushPromises()
    expect(weather.detectUserLocation).toHaveBeenCalledTimes(1)
    expect(store.toast).toBeNull()
  })

  it('Try again from Settings asks for precise location again', async () => {
    await mountToast()
    store.enablePrecise = vi.fn(async () => true)
    store.showToast({
      key: 'location.toast.unavailable',
      icon: 'location-off',
      action: 'tryAgain',
      source: 'settings'
    })
    await flushPromises()
    await wrapper.find('[data-toast-action]').trigger('click')
    await flushPromises()
    expect(store.enablePrecise).toHaveBeenCalledWith({ source: 'settings' })
  })
})
