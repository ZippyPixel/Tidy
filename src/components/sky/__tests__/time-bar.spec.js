import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import * as A from 'astronomy-engine'
import TimeBar from '@/components/sky/TimeBar.vue'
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
const NOW = parseT('2026-11-16T15:48', TZ)
const sky = createSky(A, PLACE)

let wrapper
function setup(props = {}) {
  const t = props.t ?? NOW
  const ds = dayStart(t, TZ)
  wrapper = mount(TimeBar, {
    attachTo: document.body,
    props: {
      t,
      now: NOW,
      tz: TZ,
      live: true,
      sky,
      day: sky.day(ds),
      ahead: sky.ahead(ds),
      ...props
    },
    global: { plugins: [createPinia(), activeI18n()] }
  })
  return wrapper
}
const commits = () => wrapper.emitted('commit')?.map(([t]) => formatT(t, TZ)) ?? []
/** jsdom has no stylesheet, so "visible" means: no `invisible` class and not aria-hidden */
const shown = (selector) => {
  const el = wrapper.find(selector)
  return !el.classes('invisible') && el.attributes('aria-hidden') !== 'true'
}
const typeInto = async (selector, value) => {
  const input = wrapper.find(selector)
  input.element.value = value
  await input.trigger('input')
}

describe('TimeBar', () => {
  afterEach(() => wrapper?.unmount())

  it('gives the time back when a finger on the slider turns out to be scrolling the page', () => {
    setup()
    const slider = wrapper.find('[data-slider]')
    slider.element.getBoundingClientRect = () => ({ left: 0, width: 1440 })
    const fire = (type, clientX) =>
      slider.element.dispatchEvent(new MouseEvent(type, { clientX, button: 0 }))
    fire('pointerdown', 601)
    fire('pointercancel', 0)
    expect(wrapper.emitted('preview').at(-1)).toEqual([null])
    expect(commits()).toEqual([])
  })

  it('shows the date and today, and live mode', () => {
    setup()
    expect(wrapper.find('[data-date-text]').text()).toBe('Mon, Nov 16, 2026')
    expect(wrapper.find('[data-date-tag]').text()).toBe('Today')
    expect(wrapper.find('[data-hour]').element.value).toBe('03')
    expect(wrapper.find('[data-minute]').element.value).toBe('48')
    expect(wrapper.find('[data-pm]').attributes('aria-pressed')).toBe('true')
    expect(shown('[data-live]')).toBe(true)
    expect(shown('[data-back-to-now]')).toBe(false)
  })

  it('names days ahead and offers the way back to now', () => {
    setup({ t: parseT('2026-11-21T09:00', TZ), live: false })
    expect(wrapper.find('[data-date-tag]').text()).toBe('5 days ahead')
    expect(shown('[data-back-to-now]')).toBe(true)
    expect(shown('[data-live]')).toBe(false)
    wrapper.find('[data-back-to-now]').trigger('click')
    expect(wrapper.emitted('live')).toHaveLength(1)
  })

  it.each([
    ['live', { live: true }, '[data-live]', '[data-back-to-now]'],
    [
      'a chosen time',
      { t: parseT('2026-11-21T09:00', TZ), live: false },
      '[data-back-to-now]',
      '[data-live]'
    ]
  ])('keeps Live and Back to now in one slot in %s mode', (_, props, active, inactive) => {
    setup(props)
    const slot = wrapper.find('[data-live-slot]')
    expect(slot.classes()).toContain('inline-grid')
    // both are always rendered in the same cell, so the slot is as wide as the longer label
    for (const sel of [active, inactive]) {
      expect(slot.find(sel).exists()).toBe(true)
      expect(slot.find(sel).classes()).toContain('[grid-area:1/1]')
    }
    expect(shown(active)).toBe(true)
    expect(shown(inactive)).toBe(false)
    expect(wrapper.find(inactive).classes()).toContain('invisible')
    expect(wrapper.find(inactive).attributes('aria-hidden')).toBe('true')
    // the button can only be focused (and clicked) while it is the active one
    const back = wrapper.find('[data-back-to-now]')
    if (active === '[data-back-to-now]') expect(back.attributes('tabindex')).toBeUndefined()
    else expect(back.attributes('tabindex')).toBe('-1')
  })

  it('steps a day either way at the same clock time', async () => {
    setup()
    await wrapper.find('[data-prev-day]').trigger('click')
    await wrapper.find('[data-next-day]').trigger('click')
    expect(commits()).toEqual(['2026-11-15T15:48', '2026-11-17T15:48'])
  })

  it('reads typed hours: 1–12 keep AM/PM, 13–23 are 24-hour, anything else reverts', async () => {
    setup()
    await typeInto('[data-hour]', '7')
    await typeInto('[data-hour]', '15')
    await typeInto('[data-hour]', '25')
    expect(commits()).toEqual(['2026-11-16T19:48', '2026-11-16T15:48'])
    expect(wrapper.find('[data-hour]').element.value).toBe('03')
  })

  it('waits for a second hour digit after 0–2, and applies it on blur', async () => {
    setup()
    await typeInto('[data-hour]', '1')
    expect(commits()).toEqual([])
    await wrapper.find('[data-hour]').trigger('blur')
    expect(commits()).toEqual(['2026-11-16T13:48'])
  })

  it('reads typed minutes and reverts past 59', async () => {
    setup()
    await typeInto('[data-minute]', '05')
    await typeInto('[data-minute]', '75')
    expect(commits()).toEqual(['2026-11-16T15:05'])
    expect(wrapper.find('[data-minute]').element.value).toBe('48')
  })

  it('steps and wraps with the arrow keys', async () => {
    setup({ t: parseT('2026-11-16T23:30', TZ) })
    await wrapper.find('[data-hour]').trigger('keydown', { key: 'ArrowUp' })
    await wrapper.find('[data-minute]').trigger('keydown', { key: 'ArrowDown' })
    expect(commits()).toEqual(['2026-11-16T00:30', '2026-11-16T23:29'])
  })

  it('switches AM and PM', async () => {
    setup()
    await wrapper.find('[data-am]').trigger('click')
    await wrapper.find('[data-pm]').trigger('click')
    expect(commits()).toEqual(['2026-11-16T03:48'])
  })

  it('drives the slider from the keyboard', async () => {
    setup()
    const slider = wrapper.find('[data-slider]')
    expect(slider.attributes('aria-valuenow')).toBe(String(15 * 60 + 48))
    expect(slider.attributes('aria-valuetext')).toBe('3:48 PM')
    await slider.trigger('keydown', { key: 'ArrowRight' })
    await slider.trigger('keydown', { key: 'ArrowLeft', shiftKey: true })
    await slider.trigger('keydown', { key: 'PageUp' })
    await slider.trigger('keydown', { key: 'Home' })
    await slider.trigger('keydown', { key: 'End' })
    expect(commits()).toEqual([
      '2026-11-16T15:49',
      '2026-11-16T15:38',
      '2026-11-16T16:48',
      '2026-11-16T00:00',
      '2026-11-16T23:59'
    ])
  })

  it('offers the jump chips', () => {
    setup()
    const chips = wrapper.findAll('[data-jump]').map((c) => c.text())
    expect(chips).toEqual([
      'Sunrise6:13 AM',
      'Solar noon11:43 AM',
      'Sunset5:12 PM',
      'Moonrise11:44 AM',
      'Next full moonNov 24',
      'Next new moonDec 9'
    ])
  })
})

describe('TimeBar calendar', () => {
  afterEach(() => {
    wrapper?.unmount()
    vi.unstubAllGlobals()
  })

  /** answers min-width and min-height queries, comma lists too, as a screen of this size */
  function onScreen(width, height) {
    const size = { width, height }
    const fits = (query) =>
      [...query.matchAll(/min-(width|height): (\d+)px/g)].every(
        ([, k, px]) => size[k] >= Number(px)
      )
    vi.stubGlobal('matchMedia', (query) => ({
      matches: query.split(',').some(fits),
      addEventListener() {},
      removeEventListener() {}
    }))
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
  }
  async function openCalendar() {
    setup()
    await flushPromises()
    await wrapper.get('[data-date]').trigger('click')
    await flushPromises()
    return document.querySelector('[data-calendar]')
  }

  // the popover opens upwards and needs 662px above the foot of the screen, 610 from lg
  it.each([
    ['a laptop', 1366, 650, false],
    ['a tablet', 768, 1024, false],
    ['a phone', 390, 844, true],
    ['a phone on its side', 844, 390, true],
    ['a tablet too short for the taller bar', 900, 650, true],
    ['a short window', 1280, 580, true]
  ])('opens where all of it can be reached on %s', async (_, width, height, sheet) => {
    onScreen(width, height)
    const calendar = await openCalendar()
    expect(calendar).toBeTruthy()
    expect(Boolean(calendar.closest('[data-vaul-drawer]'))).toBe(sheet)
  })

  it('scrolls inside the sheet when even that is too short', async () => {
    onScreen(844, 390)
    const calendar = await openCalendar()
    const scroller = calendar.closest('.overflow-y-auto')
    expect(scroller?.closest('[data-vaul-drawer]')).toBeTruthy()
    expect(scroller.classList).toContain('min-h-0')
  })
})
