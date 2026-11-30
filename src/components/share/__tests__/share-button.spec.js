import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import ShareButton from '@/components/share/ShareButton.vue'
import LocationHeading from '@/components/weather/LocationHeading.vue'
import { activeI18n } from '@/i18n'
import useWeatherStore from '@/stores/weather'
import fixture from '@/utils/__tests__/fixtures/weatherapi-forecast.json'

const i18n = activeI18n()

function setup(component, props = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(component, { props, global: { plugins: [pinia, i18n] } })
  return { wrapper }
}

describe('share entry points', () => {
  it('links to the share page on the moment of where it is', () => {
    const { wrapper } = setup(ShareButton, { variant: 'icon', origin: 'tides' })
    expect(wrapper.element.tagName).toBe('A')
    expect(wrapper.attributes('href')).toBe('/share?m=beach')
    expect(wrapper.attributes('aria-label')).toBe('Share the tide')
    expect(wrapper.attributes('aria-haspopup')).toBeUndefined()
    expect(setup(ShareButton).wrapper.attributes('href')).toBe('/share?m=today')
    expect(setup(ShareButton, { origin: 'sky' }).wrapper.attributes('href')).toBe('/share?m=sky')
    expect(setup(ShareButton, { origin: 'wear' }).wrapper.attributes('href')).toBe('/share?m=outfit')
  })

  it('reads "Share", and "Share today" from md', () => {
    const { wrapper } = setup(ShareButton)
    const [phone, wide] = wrapper.findAll('span')
    expect(phone.text()).toBe('Share')
    expect(phone.classes()).toContain('md:hidden')
    expect(wide.text()).toBe('Share today')
    expect(wide.classes()).toContain('md:inline')
  })

  it('sits beside the place name once the weather is in, not on the skeleton', async () => {
    const { wrapper } = setup(LocationHeading)
    expect(wrapper.find('[data-share-button]').exists()).toBe(false)
    await useWeatherStore().setValues(fixture)
    useWeatherStore().awaitingLocation = false
    await wrapper.vm.$nextTick()
    await new Promise((r) => setTimeout(r, 350))
    expect(wrapper.find('[data-share-button]').exists()).toBe(true)
  })

  it('falls back to Today for an unknown origin', () => {
    expect(setup(ShareButton, { origin: 'nowhere' }).wrapper.attributes('href')).toBe('/share?m=today')
  })
})
