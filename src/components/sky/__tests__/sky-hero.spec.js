import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import * as A from 'astronomy-engine'
import SkyHero from '@/components/sky/SkyHero.vue'
import SkyMoon from '@/components/sky/SkyMoon.vue'
import { activeI18n } from '@/i18n'
import { createSky, dayStart, formatT, parseT } from '@/utils/sky'

const PLACE = {
  name: 'Joar Sahara',
  country: 'Bangladesh',
  lat: 23.817,
  lon: 90.417,
  tz: 'Asia/Dhaka'
}
const TZ = PLACE.tz
const sky = createSky(A, PLACE)
const T = parseT('2026-12-28T16:00', TZ)

let wrapper
const plugins = () => [createPinia(), activeI18n()]

function mountHero(props = {}) {
  const t = props.t ?? T
  const ds = dayStart(t, TZ)
  wrapper = mount(SkyHero, {
    attachTo: document.body,
    props: {
      place: PLACE,
      t,
      nowMs: T,
      tz: TZ,
      live: true,
      sky,
      day: sky.day(ds),
      ahead: sky.ahead(ds),
      now: sky.instant(t),
      ...props
    },
    global: { plugins: plugins() }
  })
  return wrapper
}

describe('SkyHero', () => {
  afterEach(() => wrapper?.unmount())

  it('says where, when, which phase and when the moon is up', () => {
    mountHero()
    expect(wrapper.find('h1').text()).toBe('Joar Sahara')
    expect(wrapper.find('[data-place-tag]').text()).toBe('Bangladesh · your location')
    expect(wrapper.find('[data-when]').text()).toBe('Monday, December 28, 4:00 PM')
    expect(wrapper.find('[data-phase]').text()).toBe('Waning gibbous')
    expect(wrapper.find('[data-lit]').text()).toBe('75% lit')
    expect(wrapper.find('[data-event="rise"]').text()).toBe('Moonrise10:05 PM')
    expect(wrapper.find('[data-event="set"]').text()).toBe('Moonset10:08 AM')
    expect(wrapper.find('[data-tilt-note]').text()).toContain('Below the horizon now.')
    expect(wrapper.find('[data-home]').exists()).toBe(false)
  })

  it('says when a day has no moonrise', () => {
    mountHero({ t: parseT('2027-01-29T12:00', TZ) })
    expect(wrapper.find('[data-event="rise"]').text()).toBe('No moonrise this day—')
  })

  it('offers another place, and the way back home when away', async () => {
    mountHero({ away: true, homeName: 'Joar Sahara', place: { ...PLACE, name: 'Dhaka Division' } })
    expect(wrapper.find('[data-place-tag]').text()).toBe('Bangladesh · chosen on the globe')
    await wrapper.find('[data-place]').trigger('click')
    expect(wrapper.emitted('open-place')).toHaveLength(1)
    await wrapper.find('[data-home]').trigger('click')
    expect(wrapper.emitted('reset-place')).toHaveLength(1)
  })

  it('stands in for itself while the astronomy loads', () => {
    mountHero({ busy: true, sky: null, day: null, ahead: null, now: null })
    expect(wrapper.find('h1').text()).toBe('Joar Sahara')
    expect(wrapper.find('[data-phase]').exists()).toBe(false)
    expect(wrapper.find('[data-moon-3d]').exists()).toBe(false)
  })
})

describe('SkyMoon', () => {
  afterEach(() => {
    wrapper?.unmount()
    vi.restoreAllMocks()
  })

  function mountMoon() {
    const now = sky.instant(T)
    wrapper = mount(SkyMoon, {
      attachTo: document.body,
      props: {
        t: T,
        tz: TZ,
        view: sky.moonView(T),
        phase: now.phase,
        lit: now.lit,
        tilt: now.tilt,
        valueText: 'Monday, December 28. Waning gibbous, 75% lit'
      },
      global: { plugins: plugins() }
    })
    return wrapper
  }
  // the root sits beside a template comment, so ask for it by name
  const moon = () => wrapper.find('[data-moon-3d]')
  const commits = () => (wrapper.emitted('commit') ?? []).map(([t]) => formatT(t, TZ))

  it('shows the flat moon in the right phase without WebGL', async () => {
    mountMoon()
    await vi.dynamicImportSettled()
    await flushPromises()
    await vi.waitFor(() => expect(moon().attributes('data-state')).toBe('flat'))
    expect(wrapper.find('image').attributes('href')).toBe('/moon/disc.webp')
  })

  it('reads out the day, and moves by days from the keyboard', async () => {
    mountMoon()
    expect(moon().attributes('role')).toBe('slider')
    expect(moon().attributes('aria-valuetext')).toContain('Waning gibbous, 75% lit')
    await moon().trigger('keydown', { key: 'ArrowRight' })
    await moon().trigger('keydown', { key: 'PageDown' })
    expect(commits()).toEqual(['2026-12-29T16:00', '2026-12-21T16:00'])
  })

  it('moves a day at a time when dragged, a lunation to its own width', () => {
    mountMoon()
    moon().element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 590, height: 590 })
    const fire = (type, clientX) =>
      moon().element.dispatchEvent(new MouseEvent(type, { clientX, button: 0 }))
    fire('pointerdown', 100)
    fire('pointermove', 105) // less than half a day: nothing yet
    fire('pointermove', 200)
    fire('pointermove', 201)
    expect(wrapper.emitted('preview').map(([t]) => formatT(t, TZ))).toEqual(['2027-01-02T16:00'])
    fire('pointerup', 201)
    expect(commits()).toEqual(['2027-01-02T16:00'])
  })

  // the page shows the previewed instant until a commit ends the drag
  it('ends the drag it previewed when it is let go back where it started', () => {
    mountMoon()
    moon().element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 590, height: 590 })
    const fire = (type, clientX) =>
      moon().element.dispatchEvent(new MouseEvent(type, { clientX, button: 0 }))
    fire('pointerdown', 100)
    fire('pointermove', 200)
    fire('pointermove', 100)
    fire('pointerup', 100)
    expect(commits()).toEqual(['2026-12-28T16:00'])
  })

  it('gives the date back when the finger turns out to be scrolling the page', () => {
    mountMoon()
    moon().element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 590, height: 590 })
    const fire = (type, clientX) =>
      moon().element.dispatchEvent(new MouseEvent(type, { clientX, button: 0 }))
    fire('pointerdown', 100)
    fire('pointermove', 200)
    fire('pointercancel', 0)
    expect(wrapper.emitted('preview').at(-1)).toEqual([null])
    expect(commits()).toEqual([])
  })

  it('leaves the date alone when it is only tapped', () => {
    mountMoon()
    moon().element.dispatchEvent(new MouseEvent('pointerdown', { clientX: 10, button: 0 }))
    moon().element.dispatchEvent(new MouseEvent('pointerup', { clientX: 10, button: 0 }))
    expect(wrapper.emitted('commit')).toBeUndefined()
  })
})
