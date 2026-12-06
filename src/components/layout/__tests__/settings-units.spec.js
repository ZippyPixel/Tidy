import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import SettingsMenu from '@/components/layout/SettingsMenu.vue'
import SettingsPanel from '@/components/layout/SettingsPanel.vue'
import SettingsUnits from '@/components/layout/SettingsUnits.vue'
import { activeI18n } from '@/i18n'
import useUnitStore from '@/stores/unit'
import useWeatherStore from '@/stores/weather'
import fixture from '@/utils/__tests__/fixtures/weatherapi-forecast.json'

const i18n = activeI18n()
let pinia
let wrapper

function stubMatchMedia(matches) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: query.includes('reduce') ? false : matches,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {}
  }))
}

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
  document.body.innerHTML = ''
  document.cookie = 'tidy-units=; max-age=0; path=/'
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.unstubAllGlobals()
})

const mountUnits = (props = {}) => {
  wrapper = mount(SettingsUnits, { props, global: { plugins: [pinia, i18n] } })
  return wrapper
}
const samples = () => wrapper.findAll('[data-units-sample]').map((s) => s.text())
const rowControls = () => wrapper.findAll('[data-units-row] [role="radiogroup"]')
const checked = (group) => group.find('[aria-checked="true"]').text()
const group = () => wrapper.find('[data-units-group]')
const option = (scope, label) => scope.findAll('[role="radio"]').find((b) => b.text() === label)

describe('Settings › Units row', () => {
  it('shows the units in use and the group name, starting at the left edge', () => {
    useUnitStore().setInitial({ system: 'uk' })
    wrapper = mount(SettingsPanel, { global: { plugins: [pinia, i18n] } })
    const row = wrapper.find('[data-units-row-open]')
    expect(row.element.tagName).toBe('BUTTON')
    expect(row.classes()).toEqual(expect.arrayContaining(['text-left', 'h-14']))
    expect(row.find('[data-units-line]').text()).toBe('°C · mph · mm · mi · hPa · m')
    expect(row.find('[data-units-group-name]').text()).toBe('UK')
    const [label, name] = row.attributes('aria-labelledby').split(' ')
    expect(wrapper.find(`[id="${label}"]`).text()).toBe('Units')
    expect(wrapper.find(`[id="${name}"]`).text()).toBe('UK')
    expect(wrapper.find(`[id="${row.attributes('aria-describedby')}"]`).text()).toContain('°C')
  })

  it('emits open-units when pressed', async () => {
    wrapper = mount(SettingsPanel, { global: { plugins: [pinia, i18n] } })
    await wrapper.find('[data-units-row-open]').trigger('click')
    expect(wrapper.emitted('open-units')).toHaveLength(1)
  })
})

describe('Settings › Units page', () => {
  it('shows today’s value in each unit, value first', async () => {
    await useWeatherStore().setValues(fixture)
    mountUnits()
    expect(samples()).toEqual([
      '31°C now',
      '11 km/h now',
      '0 mm today',
      '10 km visibility',
      '1014 hPa now',
      'Metres'
    ])
  })

  it('shows the unit’s full name before data loads', () => {
    mountUnits()
    expect(samples()[1]).toBe('Kilometres per hour')
  })

  it('a group tap updates all six rows', async () => {
    await useWeatherStore().setValues(fixture)
    mountUnits()
    await option(group(), 'US').trigger('click')
    expect(rowControls().map(checked)).toEqual(['°F', 'mph', 'in', 'mi', 'inHg', 'ft'])
    expect(samples().slice(0, 5)).toEqual([
      '87°F now',
      '7 mph now',
      '0 in today',
      '6 mi visibility',
      '29.94 inHg now'
    ])
  })

  it('a row tap selects Custom and moves only that row', async () => {
    await useWeatherStore().setValues(fixture)
    mountUnits()
    await option(rowControls()[1], 'knots').trigger('click')
    expect(useUnitStore().system).toBe('custom')
    expect(checked(group())).toBe('Custom')
    expect(rowControls().map(checked)).toEqual(['°C', 'knots', 'mm', 'km', 'hPa', 'm'])
    expect(samples()[1]).toBe('6 kn now')
  })

  it('names the country only until the first change, even a confirming tap', async () => {
    useUnitStore().setInitial({ system: 'metric', setFor: 'BD' })
    mountUnits()
    expect(wrapper.find('[data-units-help]').text()).toBe('Set for Bangladesh. Change it anytime.')
    expect(wrapper.find('[data-units-help] b').text()).toBe('Bangladesh')
    await option(group(), 'Metric').trigger('click')
    expect(wrapper.find('[data-units-help]').text()).toBe('Used in most of the world')
    await option(group(), 'Custom').trigger('click')
    expect(wrapper.find('[data-units-help]').text()).toBe(
      'Your own mix. Pick a group to change them all.'
    )
  })

  it('names the country in Bengali', async () => {
    i18n.global.locale.value = 'bn'
    try {
      useUnitStore().setInitial({ system: 'metric', setFor: 'BD' })
      mountUnits()
      expect(wrapper.find('[data-units-help] b').text()).toBe('বাংলাদেশ')
    } finally {
      i18n.global.locale.value = 'en'
    }
  })

  it('labels each control and its options for assistive tech', () => {
    mountUnits()
    expect(group().attributes('aria-label')).toBe('Set every unit at once')
    expect(group().attributes('aria-describedby')).toBe(
      wrapper.find('[data-units-help]').attributes('id')
    )
    const wind = rowControls()[1]
    expect(wrapper.find(`[id="${wind.attributes('aria-labelledby')}"]`).text()).toBe('Wind')
    expect(option(wind, 'km/h').attributes('aria-label')).toBe('km/h, kilometres per hour')
    expect(option(wind, 'knots').attributes('aria-label')).toBeUndefined()
  })

  it('keeps every row 56px and the helper two lines tall', () => {
    mountUnits()
    const rows = wrapper.findAll('[data-units-row]')
    expect(rows).toHaveLength(6)
    for (const r of rows) expect(r.classes()).toContain('h-14')
    expect(wrapper.find('[data-units-help]').classes()).toContain('min-h-9')
  })

  it('has a close button only in the sheet', () => {
    expect(mountUnits({ sheet: true }).find('[aria-label="Close"]').exists()).toBe(true)
    wrapper.unmount()
    expect(mountUnits().find('[aria-label="Close"]').exists()).toBe(false)
  })
})

describe('Settings › Units navigation', () => {
  const surface = () => document.body.querySelector('[role="dialog"]')
  const page = (name) => surface().querySelector(`[data-settings-page="${name}"]`)

  async function openMenu() {
    wrapper = mount(SettingsMenu, { global: { plugins: [pinia, i18n] }, attachTo: document.body })
    await flushPromises()
    await wrapper.find('button').trigger('click')
    await flushPromises()
  }

  it('opens the Units page with focus on its title, and Back returns focus to the row', async () => {
    stubMatchMedia(true)
    await openMenu()
    surface().querySelector('[data-units-row-open]').click()
    await flushPromises()
    expect(page('units').hasAttribute('inert')).toBe(false)
    expect(page('main').hasAttribute('inert')).toBe(true)
    expect(document.activeElement.textContent.trim()).toBe('Units')
    expect(document.activeElement.tagName).toBe('H2')

    surface().querySelector('[data-units-back]').click()
    await flushPromises()
    expect(page('main').hasAttribute('inert')).toBe(false)
    expect(document.activeElement).toBe(surface().querySelector('[data-units-row-open]'))
  })

  it('on a phone the back gesture returns to Settings, and closing drops the entry', async () => {
    stubMatchMedia(false)
    const back = vi
      .spyOn(history, 'back')
      .mockImplementation(() => window.dispatchEvent(new PopStateEvent('popstate')))
    const push = vi.spyOn(history, 'pushState')
    await openMenu()
    surface().querySelector('[data-units-row-open]').click()
    await flushPromises()
    expect(push).toHaveBeenCalledTimes(1)

    // the back gesture
    window.dispatchEvent(new PopStateEvent('popstate'))
    await flushPromises()
    expect(page('main').hasAttribute('inert')).toBe(false)
    expect(surface()).toBeTruthy()

    // open again, then the back arrow goes through history
    surface().querySelector('[data-units-row-open]').click()
    await flushPromises()
    surface().querySelector('[data-units-back]').click()
    await flushPromises()
    expect(back).toHaveBeenCalledTimes(1)
    expect(page('main').hasAttribute('inert')).toBe(false)

    // open again, then × on the Units page closes everything and takes the entry back
    surface().querySelector('[data-units-row-open]').click()
    await flushPromises()
    page('units').querySelector('[aria-label="Close"]').click()
    await flushPromises()
    expect(back).toHaveBeenCalledTimes(2)
    back.mockRestore()
    push.mockRestore()
  })
})
