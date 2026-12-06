import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, ref, shallowRef } from 'vue'

import ShareCard from '@/components/share/ShareCard.vue'
import useShareData from '@/composables/useShareData'
import { activeI18n } from '@/i18n'
import useWeatherStore from '@/stores/weather'
import useTidesStore from '@/stores/tides'
import useUnitStore from '@/stores/unit'
import { parseLayout, presetLayout } from '@/utils/share/shareGrid'
import fixture from '@/utils/__tests__/fixtures/weatherapi-forecast.json'

const i18n = activeI18n()
// 2026-11-06 13:01 in Dhaka (UTC+6), the fixture's own clock
const NOW = fixture.location.localtime_epoch * 1000

async function setup({ takenAt = null, props = {}, tide = null } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  await useWeatherStore().setValues(fixture)
  if (tide) useTidesStore().nearest.data = tide
  let api
  const Host = defineComponent({
    setup() {
      api = useShareData({
        t: i18n.global.t,
        nowMs: ref(NOW),
        takenAt: ref(takenAt),
        sky: shallowRef(null)
      })
      return () =>
        h(ShareCard, {
          layout: presetLayout('today', 'story'),
          data: api.data.value,
          site: 'tidy.example',
          ...props
        })
    }
  })
  const wrapper = mount(Host, { global: { plugins: [pinia, i18n] } })
  return { wrapper, api }
}

const widgets = (wrapper) => wrapper.findAll('[data-wid]').map((d) => d.attributes('data-wid'))
const box = (wrapper, id) => wrapper.find(`[data-wid="${id}"]`).attributes('style')

afterEach(() => {
  i18n.global.locale.value = 'en'
})

describe('share card', () => {
  it('reads the stores into what the widgets say', async () => {
    const { api } = await setup()
    const d = api.data.value
    expect(d.placeName).toBe('Joar Sahara')
    expect(d.dateLine).toBe('Fri, Nov 6 · 1:01 PM')
    expect(d.temp).toBe(`${Math.round(fixture.current.temp_c)}°`)
    expect(d.summary).toBe('Sunny')
    expect(d.sunrise).toBe('6:07 AM')
    expect(d.hi).toBe(`${Math.round(fixture.forecast.forecastday[0].day.maxtemp_c)}°`)
    expect(d.feelsTemp).toBe(`${Math.round(fixture.current.feelslike_c)}°`)
    expect(api.date.value).toBe('2026-11-06')
  })

  it('has one root element, the box the export captures', async () => {
    const { wrapper } = await setup()
    const card = wrapper.findComponent(ShareCard)
    expect(card.element.classList).toContain('share-card-box')
  })

  it('places the Today layout and reads it all out in reading order', async () => {
    const { wrapper } = await setup()
    expect(widgets(wrapper)).toEqual(presetLayout('today', 'story').map((o) => o.id))
    const label = wrapper.find('[role="img"]').attributes('aria-label')
    expect(label).toContain('TIDY share card')
    expect(label.indexOf('Joar Sahara')).toBeLessThan(label.indexOf('Sunny'))
    expect(label).toContain('High ')
    expect(label).toContain('Sunrise 6:07 AM, sunset 5:16 PM')
    expect(label).toContain('Moon: Waning Crescent, 6% lit')
    expect(wrapper.text()).toContain('tidy.example')
  })

  it('puts each widget on its cells in card units, inset by one', async () => {
    const { wrapper } = await setup({ props: { layout: parseLayout('uv 2 7') } })
    // story: x0 20, cells 80 wide, y0 64, rows 480 / 9 tall
    const style = box(wrapper, 'uv')
    expect(style).toContain('left: calc(var(--u) * 181)')
    expect(style).toContain(`top: calc(var(--u) * ${+(64 + (7 * 480) / 9 + 1).toFixed(3)})`)
    expect(style).toContain('width: calc(var(--u) * 158)')
  })

  it('aligns by position: left edge, right edge, centre', async () => {
    const { wrapper } = await setup({
      props: { layout: parseLayout('wind 0 6, rain 3 6, cloud 1 7') }
    })
    expect(box(wrapper, 'wind')).toContain('align-items: flex-start')
    expect(box(wrapper, 'rain')).toContain('align-items: flex-end')
    expect(box(wrapper, 'cloud')).toContain('align-items: center')
  })

  it('nudges a left-aligned temperature and sizes it to its footprint', async () => {
    const { wrapper } = await setup({ props: { layout: parseLayout('temp 0 1') } })
    const value = wrapper.find('[data-wid="temp"] span').attributes('style')
    expect(value).toContain('font-weight: 220')
    expect(value).toMatch(/margin-left: calc\(var\(--u\) \* -/)
  })

  it('draws the Condition glyph and High & low as two lines', async () => {
    const { wrapper } = await setup({ props: { layout: parseLayout('condition 3 3, hilo 0 4') } })
    expect(wrapper.find('[data-wid="condition"] svg').exists()).toBe(true)
    expect(wrapper.findAll('[data-wid="hilo"] > div > span')).toHaveLength(2)
  })

  it('crops a sticker to the rows it uses, and shows the whole canvas while editing', async () => {
    const layout = parseLayout('wind 0 2, rain 1 3')
    const { wrapper } = await setup({ props: { look: 'sticker', layout } })
    // 18 + 2 rows × 320/6 + 8 + 18 + 16
    const hb = Math.round(18 + (2 * 320) / 6 + 42)
    expect(wrapper.find('.share-card-box').attributes('style')).toContain(
      `aspect-ratio: 360 / ${hb}`
    )
    expect(box(wrapper, 'wind')).toContain('top: calc(var(--u) * 19)')
    const edit = await setup({ props: { look: 'sticker', layout, edit: true } })
    expect(edit.wrapper.find('.share-card-box').attributes('style')).toContain(
      'aspect-ratio: 360 / 380'
    )
  })

  it('in the editor: a group of focusable buttons, and no ring, × or outline drawn', async () => {
    const { wrapper } = await setup({ props: { edit: true } })
    expect(wrapper.find('[role="group"]').exists()).toBe(true)
    const wind = wrapper.find('[data-wid="wind"]')
    expect(wind.attributes('role')).toBe('button')
    expect(wind.attributes('tabindex')).toBe('0')
    expect(wind.attributes('aria-label')).toContain('Wind, Wind ')
    expect(wind.attributes('aria-label')).toContain('1 by 1, column 1, row 7.')
    expect(wrapper.text()).not.toContain('×')
    expect(wind.attributes('style')).not.toContain('outline')
    expect(wind.attributes('style')).not.toContain('box-shadow')
  })

  it('shows the empty state only in the editor', async () => {
    const editor = await setup({ props: { edit: true, layout: [] } })
    expect(editor.wrapper.text()).toContain('Drag widgets here')
    const exported = await setup({ props: { layout: [] } })
    expect(exported.wrapper.text()).not.toContain('Drag widgets here')
  })

  it('draws the grid in the editor when asked, never in the export', async () => {
    const editor = await setup({ props: { edit: true, grid: true } })
    expect(editor.wrapper.findAll('.share-fade span')).toHaveLength(36)
    const exported = await setup({ props: { grid: true } })
    expect(exported.wrapper.find('.share-fade').exists()).toBe(false)
  })

  it('drops the link text when the link is off', async () => {
    const { wrapper } = await setup({ props: { link: false } })
    expect(wrapper.text()).not.toContain('tidy.example')
    expect(wrapper.text()).toContain('TIDY')
  })

  it('shows the tide now with a rising arrow', async () => {
    const start = Math.floor(NOW / 1000) - 600
    const tide = {
      station: { id: 'x' },
      timeline: { start, stepSec: 600, levels: [100, 110, 120, 130] }
    }
    const { wrapper, api } = await setup({ tide, props: { layout: parseLayout('tide 0 8') } })
    expect(api.data.value.tide).toEqual({ value: '1.10', unit: 'm', rising: true })
    expect(widgets(wrapper)).toEqual(['tide'])
    expect(wrapper.find('[role="img"]').attributes('aria-label')).toContain(
      'Tide 1.10 m and rising'
    )
  })

  it('formats in the chosen unit', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useUnitStore().setInitial({ system: 'us' })
    await useWeatherStore().setValues(fixture)
    let api
    mount(
      defineComponent({
        setup() {
          api = useShareData({
            t: i18n.global.t,
            nowMs: ref(NOW),
            takenAt: ref(null),
            sky: shallowRef(null)
          })
          return () => null
        }
      }),
      { global: { plugins: [pinia, i18n] } }
    )
    expect(api.data.value.temp).toBe(`${Math.round(fixture.current.temp_f)}°`)
    expect(api.data.value.wind.unit).toBe('mph')
  })

  it('leaves the weather cells empty for a photo the forecast has no hour for', async () => {
    const { wrapper, api } = await setup({ takenAt: NOW - 30 * 86400 * 1000 })
    expect(api.hasWeather.value).toBe(false)
    expect(api.data.value.temp).toBe('')
    expect(api.data.value.dateLine.startsWith('Taken ')).toBe(true)
    expect(widgets(wrapper)).not.toContain('wind')
    // the date stays where it was: nothing reflows
    expect(box(wrapper, 'date')).toContain('left: calc(var(--u) * 181)')
  })

  it('uses the forecast hour for a photo taken today', async () => {
    const { api } = await setup({ takenAt: NOW - 3 * 3600 * 1000 })
    expect(api.hasWeather.value).toBe(true)
    const hour = fixture.forecast.forecastday[0].hour[10]
    expect(api.data.value.temp).toBe(`${Math.round(hour.temp_c)}°`)
    expect(api.data.value.aqi).toBe(null)
  })
})
