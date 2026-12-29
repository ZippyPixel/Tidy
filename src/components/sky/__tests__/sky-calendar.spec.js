import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import * as A from 'astronomy-engine'
import SkyCalendar from '@/components/sky/SkyCalendar.vue'
import { activeI18n } from '@/i18n'
import { createSky, parseT } from '@/utils/sky'

const TZ = 'Asia/Dhaka'
const NOW = parseT('2026-12-29T16:15', TZ)
const sky = createSky(A, { lat: 23.817, lon: 90.417, tz: TZ })

let wrapper
function setup(t = '2026-12-29T16:15') {
  wrapper = mount(SkyCalendar, {
    attachTo: document.body,
    props: { sky, t: parseT(t, TZ), now: NOW, tz: TZ },
    global: { plugins: [createPinia(), activeI18n()] }
  })
}
const title = () => wrapper.get('[data-cal-title]').text()
const press = (name) => wrapper.get(`[data-cal-${name}]`).trigger('click')
const choose = (kind, text) =>
  wrapper
    .findAll(`[data-${kind}]`)
    .find((b) => b.text() === text)
    .trigger('click')
const texts = (kind) => wrapper.findAll(`[data-${kind}]`).map((b) => b.text())
const pressed = (kind) =>
  wrapper
    .findAll(`[data-${kind}]`)
    .filter((b) => b.attributes('aria-pressed') === 'true')
    .map((b) => b.text())
const current = (kind) =>
  wrapper
    .findAll(`[data-${kind}]`)
    .filter((b) => b.attributes('aria-current') === 'date')
    .map((b) => b.text())
const off = (name) => wrapper.get(`[data-cal-${name}]`).attributes('aria-disabled') === 'true'

describe('SkyCalendar', () => {
  afterEach(() => {
    wrapper?.unmount()
    activeI18n().global.locale.value = 'en'
  })

  it('opens on the days of the chosen month', () => {
    setup()
    expect(title()).toBe('December 2026')
    expect(texts('day')).toHaveLength(42)
    expect(texts('month')).toHaveLength(0)
    expect(texts('year')).toHaveLength(0)
  })

  it('opens the months of the year from the title, and its days from a month', async () => {
    setup()
    await press('open')
    expect(title()).toBe('2026')
    expect(texts('month')).toEqual('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '))
    expect(texts('day')).toHaveLength(0)
    await choose('month', 'May')
    expect(title()).toBe('May 2026')
    expect(texts('day')).toHaveLength(42)
  })

  it('reaches May 2031 from December 2026 in five presses', async () => {
    setup()
    await press('open')
    await press('open')
    expect(title()).toBe('2016 – 2027')
    expect(texts('year')).toEqual(Array.from({ length: 12 }, (_, i) => String(2016 + i)))
    await press('next')
    expect(title()).toBe('2028 – 2039')
    await choose('year', '2031')
    expect(title()).toBe('2031')
    await choose('month', 'May')
    expect(title()).toBe('May 2031')
  })

  it('goes back to the days it came from when no year is chosen', async () => {
    setup()
    await press('open')
    await press('open')
    await press('next')
    await press('open')
    expect(title()).toBe('December 2026')
    expect(texts('day')).toHaveLength(42)
  })

  it('steps by a month, a year or twelve years', async () => {
    setup()
    await press('next')
    expect(title()).toBe('January 2027')
    await press('open')
    await press('prev')
    expect(title()).toBe('2026')
    await press('open')
    await press('prev')
    expect(title()).toBe('2004 – 2015')
  })

  it('names the arrows for what they step by', async () => {
    setup()
    const names = () =>
      ['prev', 'next'].map((n) => wrapper.get(`[data-cal-${n}]`).attributes('aria-label'))
    expect(names()).toEqual(['Previous month', 'Next month'])
    await press('open')
    expect(names()).toEqual(['Previous year', 'Next year'])
    await press('open')
    expect(names()).toEqual(['Previous 12 years', 'Next 12 years'])
  })

  it('leaves the chosen date alone until a day is picked', async () => {
    setup()
    await press('open')
    await press('open')
    await choose('year', '2020')
    await choose('month', 'Feb')
    expect(wrapper.emitted('pick')).toBeUndefined()
    await choose('day', '15')
    expect(wrapper.emitted('pick')).toHaveLength(1)
    expect(wrapper.emitted('pick')[0][0]).toMatchObject({ y: 2020, mo: 1, d: 15 })
  })

  it('marks the chosen and the current month and year, each only where it belongs', async () => {
    setup('2025-03-10T09:00')
    await press('open')
    expect(pressed('month')).toEqual(['Mar'])
    expect(current('month')).toEqual([])
    await press('next')
    expect(pressed('month')).toEqual([])
    expect(current('month')).toEqual(['Dec'])
    await press('open')
    expect(pressed('year')).toEqual(['2025'])
    expect(current('year')).toEqual(['2026'])
  })

  it('stops at 1900 and 2100', async () => {
    setup('2100-12-05T09:00')
    expect(off('prev')).toBe(false)
    expect(off('next')).toBe(true)
    await press('next')
    expect(title()).toBe('December 2100')
    await press('open')
    expect(off('next')).toBe(true)
    await press('open')
    expect(off('next')).toBe(true)
    const open = wrapper.findAll('[data-year]').filter((b) => b.attributes('disabled') == null)
    expect(open.map((b) => b.text())).toEqual(['2100'])
    wrapper.unmount()

    setup('1900-01-05T09:00')
    expect(off('prev')).toBe(true)
    expect(off('next')).toBe(false)
  })

  it('leads back from a linked date outside those years', async () => {
    setup('1850-06-05T09:00')
    expect(title()).toBe('June 1850')
    expect(off('prev')).toBe(true)
    expect(off('next')).toBe(false)
    await press('open')
    await press('open')
    await press('next')
    expect(title()).toBe('1860 – 1871')
  })

  it('keeps the focus in the calendar as one grid gives way to the next', async () => {
    setup()
    await press('open')
    await press('open')
    await choose('year', '2027')
    expect(document.activeElement.textContent.trim()).toBe('Dec')
    await choose('month', 'Feb')
    expect(document.activeElement.hasAttribute('data-day')).toBe(true)
    expect(document.activeElement.textContent.trim()).toBe('1')
  })

  it('has one box of a fixed height for every grid, and keeps the line below it', async () => {
    setup()
    const box = wrapper.get('[data-cal-grid]').element
    const height = [...box.classList].filter((c) => c.startsWith('h-['))
    expect(height).toHaveLength(1)
    const note = () => wrapper.get('[data-cal-note]')
    expect(note().classes('invisible')).toBe(false)
    for (const kind of ['month', 'year']) {
      await press('open')
      expect(wrapper.get('[data-cal-grid]').element).toBe(box)
      expect(box.querySelectorAll(`[data-${kind}]`)).toHaveLength(12)
      expect([...box.classList].filter((c) => c.startsWith('h-['))).toEqual(height)
      expect(note().classes('invisible')).toBe(true)
    }
  })

  it('speaks Bengali', async () => {
    activeI18n().global.locale.value = 'bn'
    setup()
    await press('open')
    expect(title()).toBe('২০২৬')
    expect(texts('month')[4]).toBe('মে')
    await press('open')
    expect(title()).toBe('২০১৬ – ২০২৭')
    expect(texts('year')[0]).toBe('২০১৬')
  })
})
