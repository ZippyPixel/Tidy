import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { POLL_MS, useGeoPermission } from '@/composables/useGeoPermission'
import useLocationStore from '@/stores/location'

let pinia
let wrapper
let store

function stubPermissions(state = 'prompt') {
  const status = { state, onchange: null }
  const permissions = { query: vi.fn(async () => status) }
  vi.stubGlobal('navigator', {
    ...navigator,
    permissions,
    geolocation: { getCurrentPosition: vi.fn() }
  })
  return { status, permissions }
}

async function mountHarness() {
  store = useLocationStore(pinia)
  vi.spyOn(store, 'checkPermission')
  vi.spyOn(store, 'applyPermission')
  const Harness = defineComponent({
    setup() {
      useGeoPermission(store)
      return () => h('div')
    }
  })
  wrapper = mount(Harness, { global: { plugins: [pinia] } })
  await flushPromises()
}

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  sessionStorage.clear()
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
})

afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useGeoPermission', () => {
  it('reads the permission on mount and hands it to the store (never prompts)', async () => {
    stubPermissions('denied')
    await mountHarness()
    expect(store.checkPermission).toHaveBeenCalledWith('denied')
    expect(store.permission).toBe('denied')
    expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('restores the session intent before the first read', async () => {
    sessionStorage.setItem('tidy-geo', JSON.stringify({ wasDenied: true, wantsPrecise: true }))
    stubPermissions('prompt')
    await mountHarness()
    expect(store.wasDenied).toBe(true)
    expect(store.wantsPrecise).toBe(true)
  })

  it('follows change events', async () => {
    const { status } = stubPermissions('denied')
    await mountHarness()
    status.state = 'prompt'
    status.onchange()
    expect(store.applyPermission).toHaveBeenLastCalledWith('prompt')
  })

  it('does not poll or listen to focus while the guidance is closed', async () => {
    const { permissions } = stubPermissions('denied')
    await mountHarness()
    vi.advanceTimersByTime(POLL_MS * 3)
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(permissions.query).toHaveBeenCalledTimes(1)
  })

  it('while the guidance is open: re-reads on focus, on becoming visible, and every 2 s', async () => {
    const { permissions } = stubPermissions('denied')
    await mountHarness()
    store.openGuide('settings')
    await nextTick()

    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(permissions.query).toHaveBeenCalledTimes(2)

    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(permissions.query).toHaveBeenCalledTimes(3)

    vi.advanceTimersByTime(POLL_MS)
    await flushPromises()
    expect(permissions.query).toHaveBeenCalledTimes(4)
  })

  it('a re-read that finds a change acts on it (Safari without change events)', async () => {
    const { status } = stubPermissions('denied')
    await mountHarness()
    store.openGuide('settings')
    await nextTick()
    status.state = 'prompt'
    vi.advanceTimersByTime(POLL_MS)
    await flushPromises()
    expect(store.applyPermission).toHaveBeenLastCalledWith('prompt')
  })

  it('stops when the guidance closes', async () => {
    const { permissions } = stubPermissions('denied')
    await mountHarness()
    store.openGuide('settings')
    await nextTick()
    store.closeGuide()
    await nextTick()
    vi.advanceTimersByTime(POLL_MS * 3)
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(permissions.query).toHaveBeenCalledTimes(1)
  })

  it('without a Permissions API: nothing to read, permission stays unknown', async () => {
    vi.stubGlobal('navigator', { ...navigator, permissions: undefined })
    await mountHarness()
    expect(store.checkPermission).toHaveBeenCalledWith(null)
    expect(store.permission).toBeNull()
  })

  it('lets go of the status on unmount', async () => {
    const { status } = stubPermissions('denied')
    await mountHarness()
    wrapper.unmount()
    wrapper = null
    expect(status.onchange).toBeNull()
  })
})
