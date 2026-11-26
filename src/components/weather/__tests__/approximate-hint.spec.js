import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LocationHeading from '@/components/weather/LocationHeading.vue'
import { activeI18n } from '@/i18n'
import useLocationStore from '@/stores/location'
import useWeatherStore from '@/stores/weather'
import fixture from '@/utils/__tests__/fixtures/weatherapi-forecast.json'

const i18n = activeI18n()
let pinia

async function render(fallback, load) {
  const location = useLocationStore(pinia)
  location.setInitial({ fallback, source: fallback.source })
  await load(useWeatherStore(pinia))
  const wrapper = mount(LocationHeading, { global: { plugins: [pinia, i18n] } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  globalThis.$fetch = vi.fn(async () => fixture)
})

describe('"Approximate" next to the place name', () => {
  const ip = { lat: 51.5074, lon: -0.1278, source: 'ip' }

  it('shows for the IP place', async () => {
    const w = await render(ip, (s) => s.getWeatherByCoords(ip.lat, ip.lon))
    expect(w.find('[data-approximate]').text()).toBe('Approximate')
  })

  it('goes away after a city search', async () => {
    const w = await render(ip, (s) => s.getCityWeather('id:123'))
    expect(w.find('[data-approximate]').exists()).toBe(false)
  })

  it('does not show for the Dhaka default', async () => {
    const dhaka = { lat: 23.8103, lon: 90.4125, source: 'default' }
    const w = await render(dhaka, (s) => s.getWeatherByCoords(dhaka.lat, dhaka.lon))
    expect(w.find('[data-approximate]').exists()).toBe(false)
  })
})
