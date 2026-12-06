import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { renderNow } from '@/utils/renderClock'
import useClockStore from '@/stores/clock'
import PlanetaryInfo from '@/components/weather/PlanetaryInfo.vue'
import { activeI18n } from '@/i18n'

const T0 = Date.UTC(2026, 11, 4, 13, 59, 30)

describe('renderNow', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(T0)
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('stamps one instant on the server and keeps returning it', () => {
    expect(renderNow(true)).toBe(T0)
    vi.setSystemTime(T0 + 45_000)
    expect(renderNow(true)).toBe(T0)
    expect(useClockStore().renderedAt).toBe(T0)
  })

  it('hydrates from the server’s instant, even after the minute turned over', () => {
    useClockStore().renderedAt = T0
    vi.setSystemTime(T0 + 45_000)
    expect(renderNow(false)).toBe(T0)
  })

  it('is the real time on the client once hydration is over', () => {
    vi.setSystemTime(T0 + 45_000)
    expect(renderNow(false)).toBe(T0 + 45_000)
  })

  it('is the real time without a store', () => {
    setActivePinia(undefined)
    expect(renderNow(false)).toBe(T0)
  })

  it('a card starts from the server’s instant, then moves to the real time once mounted', async () => {
    const pinia = createPinia()
    useClockStore(pinia).renderedAt = T0
    vi.setSystemTime(T0 + 45_000)
    let first
    const Probe = {
      ...PlanetaryInfo,
      beforeMount() {
        first = this.nowMs
      }
    }
    const wrapper = mount(Probe, { global: { plugins: [pinia, activeI18n()] } })
    expect(first).toBe(T0)
    expect(wrapper.vm.nowMs).toBe(T0 + 45_000)
    wrapper.unmount()
  })
})
