import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import * as A from 'astronomy-engine'
import ComingUp from '@/components/sky/ComingUp.vue'
import SkyPathChart from '@/components/sky/SkyPathChart.vue'
import WhereToLook from '@/components/sky/WhereToLook.vue'
import { activeI18n } from '@/i18n'
import { createSky, dayStart, formatT, nextDayStart, parseT } from '@/utils/sky'

const PLACE = {
  name: 'Joar Sahara',
  country: 'Bangladesh',
  lat: 23.817,
  lon: 90.417,
  tz: 'Asia/Dhaka'
}
const TZ = PLACE.tz
const sky = createSky(A, PLACE)

let wrapper
function mountCard(
  component,
  { t = parseT('2026-11-16T15:48', TZ), sky: s = sky, tz = TZ, props = {} } = {}
) {
  const ds = dayStart(t, tz)
  wrapper = mount(component, {
    attachTo: document.body,
    props: {
      t,
      tz,
      day: s.day(ds),
      nextDay: s.day(nextDayStart(ds, tz)),
      now: s.instant(t),
      ...props
    },
    global: { plugins: [createPinia(), activeI18n()] }
  })
  return wrapper
}

describe('sky path chart', () => {
  afterEach(() => wrapper?.unmount())

  it('reads out the sun and moon at the instant', () => {
    mountCard(SkyPathChart)
    const reads = wrapper.findAll('[data-read]').map((r) => r.text())
    expect(reads[1]).toBe(
      'Sun · Daylight17° above the horizonWSW (240°) · sets 5:12 PM (in 1h 24m)'
    )
    // the moon leads: it is what the page is about
    expect(reads[0]).toContain('Moon · Waxing crescent, 40% lit42° above the horizonSSE')
    expect(reads[0]).toContain('sets 10:57 PM')
    expect(wrapper.find('svg[role="img"]').attributes('aria-label')).toBe(
      'Height of the sun and moon through Monday, November 16. Sunrise 6:13 AM, sunset 5:12 PM, moonrise 11:44 AM, moonset 10:57 PM.'
    )
  })

  it('names where the moon comes up and goes down, clear of its own path', () => {
    mountCard(SkyPathChart)
    const marks = wrapper.findAll('[data-moon-mark]')
    expect(marks.map((m) => m.text())).toEqual(['Moonrise11:44 AM', 'Moonset10:57 PM'])
    // the path climbs to the right of the rise and comes down to the left of the set
    expect(marks[0].attributes('style')).toContain('right:')
    expect(marks[1].attributes('style')).toMatch(/right: 4\.\d+%/) // too near the edge to go right
  })

  it('has no sunrise or sunset to mark in the polar night', () => {
    const oslo = 'Europe/Oslo'
    mountCard(SkyPathChart, {
      sky: createSky(A, { lat: 69.65, lon: 18.96, tz: oslo }),
      tz: oslo,
      t: parseT('2026-12-03T12:00', oslo)
    })
    expect(wrapper.text()).not.toContain('Sunrise')
    expect(wrapper.findAll('[data-read]')[1].text()).toContain('stays below the horizon')
  })

  it('scrubs the time with the pointer, snapped to 5 minutes', async () => {
    mountCard(SkyPathChart)
    const scrub = wrapper.find('[data-scrub]')
    scrub.element.getBoundingClientRect = () => ({ left: 0, width: 1440 })
    const fire = (type, clientX) =>
      scrub.element.dispatchEvent(new MouseEvent(type, { clientX, button: 0 }))
    fire('pointerdown', 601)
    fire('pointermove', 722)
    fire('pointerup', 722)
    expect(wrapper.emitted('preview').map(([m]) => m)).toEqual([600, 720])
    expect(wrapper.emitted('commit')).toEqual([[720]])
  })

  // the browser takes the finger over (pointercancel) once it is scrolling the page
  it('gives the time back when the finger turns out to be scrolling the page', () => {
    mountCard(SkyPathChart)
    const scrub = wrapper.find('[data-scrub]')
    scrub.element.getBoundingClientRect = () => ({ left: 0, width: 1440 })
    const fire = (type, clientX) =>
      scrub.element.dispatchEvent(new MouseEvent(type, { clientX, button: 0 }))
    fire('pointerdown', 601)
    fire('pointercancel', 0)
    expect(wrapper.emitted('preview')).toEqual([[600], [null]])
    expect(wrapper.emitted('commit')).toBeUndefined()
  })
})

describe('where to look', () => {
  afterEach(() => wrapper?.unmount())

  it('says where the sun and moon are', () => {
    mountCard(WhereToLook)
    const looks = wrapper.findAll('[data-look]').map((r) => r.text())
    expect(looks[1]).toBe('Sun17° high, towards the WSW (240°)')
    expect(looks[0]).toMatch(/^Moon42° high, towards the SSE \(\d+°\)$/)
  })

  it('puts a body below the horizon outside the rim and says when it rises', () => {
    mountCard(WhereToLook, { t: parseT('2026-11-16T21:00', TZ) })
    const [x, y] = [
      Number(wrapper.find('[data-sun]').attributes('cx')),
      Number(wrapper.find('[data-sun]').attributes('cy'))
    ]
    expect(Math.hypot(x - 120, y - 120)).toBeCloseTo(101, 0)
    expect(wrapper.findAll('[data-look]')[1].text()).toContain('Rises 6:14 AM.')
  })

  it('shows the tracks above the horizon only', () => {
    mountCard(WhereToLook)
    const sunTrack = wrapper.find('path.stroke-sun-arc-ahead').attributes('d')
    expect(sunTrack.startsWith('M')).toBe(true)
    expect(sunTrack.match(/M/g)).toHaveLength(1)
  })
})

describe('commit format', () => {
  it('rounds trips through the place clock', () => {
    expect(formatT(parseT('2026-11-16T15:48', TZ), TZ)).toBe('2026-11-16T15:48')
  })
})

describe('prayer times', () => {
  afterEach(() => wrapper?.unmount())

  async function mountPrayer({
    place = PLACE,
    at = '2026-11-16T15:48',
    pinia = createPinia()
  } = {}) {
    const { default: PrayerTimes } = await import('@/components/sky/PrayerTimes.vue')
    const s = place === PLACE ? sky : createSky(A, place)
    const t = parseT(at, place.tz)
    wrapper = mount(PrayerTimes, {
      props: { t, tz: place.tz, sky: s, ds: dayStart(t, place.tz) },
      global: { plugins: [pinia, activeI18n()] }
    })
    return wrapper
  }
  const times = () => wrapper.findAll('[data-prayer]').map((r) => r.text())

  it('lists Karachi / Hanafi times with the current prayer counted down to its end', async () => {
    await mountPrayer()
    expect(times()).toEqual([
      'FajrDawn4:55 AM',
      'SunriseFajr ends6:13 AM',
      'DhuhrJust after midday11:43 AM',
      'AsrNow · 1h 24m left3:37 PM',
      'MaghribSunset5:12 PM',
      'IshaNight6:31 PM'
    ])
    expect(wrapper.find('[aria-current="time"]').text()).toMatch(/^Asr/)
    expect(wrapper.find('[data-method]').text()).toBe('Karachi18° / 18°')
  })

  it('ends Fajr at sunrise and counts down to Dhuhr with nothing current', async () => {
    await mountPrayer({ at: '2026-11-16T05:30' })
    expect(times()[0]).toBe('FajrNow · 43m left4:55 AM')
    wrapper.unmount()
    await mountPrayer({ at: '2026-11-16T09:43' })
    expect(wrapper.find('[aria-current="time"]').exists()).toBe(false)
    expect(times()[2]).toBe('DhuhrNext · in 2h 00m11:43 AM')
  })

  it('keeps last night’s Isha current until Fajr', async () => {
    await mountPrayer({ at: '2026-11-16T03:00' })
    const current = wrapper.find('[aria-current="time"]').text()
    expect(current).toMatch(/^IshaFrom last night · 1h 5\dm left/)
  })

  it('switches Asr to Standard and cycles the method, remembering both', async () => {
    document.cookie = 'tidy-prayer=; max-age=0; path=/'
    await mountPrayer()
    await wrapper.find('[data-asr="standard"]').trigger('click')
    expect(times()[3]).toBe('AsrNow · 1h 24m left2:50 PM')
    await wrapper.find('[data-method]').trigger('click')
    expect(wrapper.find('[data-method]').text()).toBe('Muslim World League18° / 17°')
    expect(document.cookie).toContain('tidy-prayer=mwl%7Cstandard')
  })

  it('keeps Isha current until tomorrow’s Fajr once it begins', async () => {
    await mountPrayer({ at: '2026-11-16T22:00' })
    expect(wrapper.find('[data-prayer-day]').text()).toMatch(/^Fajr tomorrow 4:5\d AM$/)
    expect(wrapper.find('[aria-current="time"]').text()).toMatch(/^IshaNow · 6h 5\dm left/)
  })

  it('shows a dash where the sun never reaches the angle', async () => {
    await mountPrayer({
      place: { lat: 69.65, lon: 18.96, tz: 'Europe/Oslo' },
      at: '2026-12-03T12:00'
    })
    const rows = times()
    expect(rows[1]).toMatch(/—$/)
    expect(rows[3]).toMatch(/—$/)
    expect(rows[4]).toMatch(/—$/)
  })
})

describe('planets', () => {
  afterEach(() => wrapper?.unmount())

  it('lists Mercury to Saturn with brightness and rise/set', async () => {
    const { default: PlanetsCard } = await import('@/components/sky/PlanetsCard.vue')
    mountCard(PlanetsCard, { t: parseT('2026-11-16T19:00', TZ) })
    const rows = wrapper.findAll('[data-planet]')
    expect(rows.map((r) => r.text().match(/^[A-Z][a-z]+/)[0])).toEqual([
      'Mercury',
      'Venus',
      'Mars',
      'Jupiter',
      'Saturn'
    ])
    for (const r of rows) expect(r.text()).toMatch(/↑ (\d+:\d\d [AP]M|—)\s+↓ (\d+:\d\d [AP]M|—)$/)
    // nothing is "visible" in daylight
    wrapper.unmount()
    mountCard(PlanetsCard)
    expect(wrapper.find('[data-visible]').exists()).toBe(false)
    expect(wrapper.text()).toMatch(/hidden by daylight|Below the horizon/)
  })
})

describe('coming up', () => {
  afterEach(() => {
    wrapper?.unmount()
    vi.useRealTimers()
  })

  async function mountAhead({
    now = parseT('2026-11-17T10:00', TZ),
    at = '2026-11-16T15:48'
  } = {}) {
    const t = parseT(at, TZ)
    wrapper = mount(ComingUp, {
      attachTo: document.body,
      props: {
        tz: TZ,
        now,
        sky: createSky(A, PLACE),
        ds: dayStart(t, TZ),
        placeName: 'Joar Sahara',
        lat: PLACE.lat
      },
      global: { plugins: [createPinia(), activeI18n()] }
    })
    return wrapper
  }

  it('shows the first 10 with the full date, counted from today rather than the chosen day', async () => {
    await mountAhead()
    const rows = wrapper.findAll('[data-ahead]')
    expect(rows).toHaveLength(10)
    expect(rows[0].text()).toContain('Leonids meteor shower')
    expect(rows[0].find('[data-ahead-date]').text()).toBe('Tue, Nov 17, 2026')
    // today is Nov 17, though the page shows Nov 16
    expect(rows[0].find('[data-ahead-in]').text()).toBe('today')
    expect(rows[1].find('[data-ahead-date]').text()).toBe('Thu, Nov 26, 2026')
    expect(rows[1].find('[data-ahead-in]').text()).toBe('in 9 days')
  })

  it('counts back for events before today', async () => {
    await mountAhead({ now: parseT('2026-12-01T10:00', TZ) })
    expect(wrapper.findAll('[data-ahead-in]')[1].text()).toBe('5 days ago')
  })

  it('loads the next 10 at the end of the list, up to three years', async () => {
    vi.useFakeTimers()
    await mountAhead()
    await wrapper.find('[data-ahead-more]').trigger('click')
    expect(wrapper.find('[data-ahead-loading]').exists()).toBe(true)
    await vi.runAllTimersAsync()
    expect(wrapper.findAll('[data-ahead]')).toHaveLength(20)
    for (let i = 0; i < 20 && wrapper.find('[data-ahead-more]').exists(); i++) {
      await wrapper.find('[data-ahead-more]').trigger('click')
      await vi.runAllTimersAsync()
    }
    expect(wrapper.find('[data-ahead-end]').text()).toBe("That's everything up to November 2029.")
    const dates = wrapper.findAll('[data-ahead-date]').map((d) => d.text())
    expect(dates.at(-1)).toMatch(/2029$/)
  })

  it('opens the details instead of jumping, and jumps from there', async () => {
    await mountAhead()
    await wrapper.findAll('[data-ahead]')[1].trigger('click')
    await flushPromises()
    const detail = document.querySelector('[data-event-detail]')
    expect(detail).not.toBeNull()
    expect(wrapper.emitted('commit')).toBeUndefined()
    expect(detail.querySelector('[data-event-label]').textContent).toBe('Moon closest to Earth')
    expect(detail.querySelector('[data-event-when]').textContent).toMatch(
      /^Thu, Nov 26, 2026 · \d+:\d\d [AP]M · in 9 days$/
    )
    const tiles = [...detail.querySelectorAll('[data-tile]')].map((x) => x.textContent)
    expect(tiles[0]).toMatch(/^Distance359,\d{3} km/)
    detail.querySelector('[data-event-jump]').click()
    // on a phone the drawer closes through history.back(); the jump waits for that
    await new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
    await flushPromises()
    expect(formatT(wrapper.emitted('commit')[0][0], TZ).slice(0, 10)).toBe('2026-11-26')
  })

  it('describes an eclipse in its detail', async () => {
    vi.useFakeTimers()
    await mountAhead()
    while (!wrapper.findAll('[data-ahead]').some((r) => r.text().includes('lunar eclipse'))) {
      await wrapper.find('[data-ahead-more]').trigger('click')
      await vi.runAllTimersAsync()
    }
    vi.useRealTimers()
    await wrapper
      .findAll('[data-ahead]')
      .find((r) => r.text().includes('lunar eclipse'))
      .trigger('click')
    await flushPromises()
    const labels = [
      ...document.querySelectorAll('[data-event-detail] [data-tile] span:first-child')
    ].map((x) => x.textContent)
    expect(labels).toEqual(expect.arrayContaining(['Type', 'Peak', 'Moon at the peak', 'Lasts']))
    expect(document.querySelector('[data-event-note]').textContent).toContain('safe to watch')
  })
})

describe('sun', () => {
  afterEach(() => wrapper?.unmount())

  async function mountSun(place = PLACE, at = '2026-12-28T16:00') {
    const { default: SunCard } = await import('@/components/sky/SunCard.vue')
    const s = createSky(A, place)
    const t = parseT(at, place.tz)
    const ds = dayStart(t, place.tz)
    wrapper = mount(SunCard, {
      props: {
        t,
        tz: place.tz,
        day: s.day(ds),
        prevDay: s.day(dayStart(ds - 1, place.tz)),
        now: s.instant(t)
      },
      global: { plugins: [createPinia(), activeI18n()] }
    })
    return wrapper
  }

  it('draws the day, its length and its events', async () => {
    await mountSun()
    const tiles = wrapper.findAll('[data-tile]').map((x) => x.text())
    expect(tiles[0]).toBe('Day length10h 41m0m 12s longer than the day before')
    expect(tiles[1]).toBe('Shadow3.7 × heightA 1 m pole casts 3.7 m')
    expect(wrapper.findAll('[data-sun-row]')).toHaveLength(7)
    expect(wrapper.find('[data-dome-sun]').exists()).toBe(true)
  })

  it.each([
    ['the polar night', '2026-12-28T12:00', 'stays below the horizon'],
    ['the midnight sun', '2027-06-21T12:00', 'up all day']
  ])('says so in %s, and still draws', async (_, at, text) => {
    await mountSun({ lat: 69.65, lon: 18.96, tz: 'Europe/Oslo' }, at)
    expect(wrapper.find('[data-tile]').text()).toBe(`Day length—${text}`)
    expect(wrapper.html()).not.toMatch(/NaN|Infinity/)
  })
})

describe('moon', () => {
  afterEach(() => wrapper?.unmount())

  it('lays out the lunation with the chosen day in it, and goes to a picked day', async () => {
    const { default: MoonCard } = await import('@/components/sky/MoonCard.vue')
    const t = parseT('2026-12-28T16:00', TZ)
    mountCard(MoonCard, { t, props: { sky, ahead: sky.ahead(dayStart(t, TZ)) } })
    const days = wrapper.findAll('[data-lunation-day]')
    // Dec 9 (new moon) to Jan 7, the day before the next one
    expect(days).toHaveLength(30)
    expect(days[0].attributes('aria-label')).toMatch(/^Wednesday, December 9, \d% lit$/)
    expect(wrapper.findAll('[aria-current="date"]')).toHaveLength(1)
    expect(wrapper.find('[aria-current="date"]').text()).toBe('28')
    await days[15].trigger('click')
    expect(formatT(wrapper.emitted('commit')[0][0], TZ)).toBe('2026-12-24T16:00')
  })
})

describe('sun, earth and moon', () => {
  afterEach(() => wrapper?.unmount())

  it('turns a place on the orbit into the date the moon is there', async () => {
    const { default: SunEarthMoon } = await import('@/components/sky/SunEarthMoon.vue')
    const t = parseT('2026-12-28T16:00', TZ)
    wrapper = mount(SunEarthMoon, {
      attachTo: document.body,
      props: { t, tz: TZ, now: sky.instant(t), place: PLACE, sky },
      global: { plugins: [createPinia(), activeI18n()] }
    })
    // the drawing at its own size, so client pixels are its units: Earth at 214,116, orbit 80
    wrapper.vm.$refs.diagram.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 360,
      height: 232
    })
    const moon = wrapper.find('[data-orbit-moon]')
    const fire = (type, clientX, clientY) =>
      moon.element.dispatchEvent(new MouseEvent(type, { clientX, clientY, button: 0 }))
    fire('pointerdown', 254, 47)
    fire('pointermove', 214, 36) // last quarter: straight up
    fire('pointerup', 214, 36)
    const at = wrapper.emitted('commit')[0][0]
    expect(A.MoonPhase(new Date(at))).toBeCloseTo(270, 1)
    expect(formatT(at, TZ).slice(0, 10)).toBe('2026-12-31')
    await moon.trigger('keydown', { key: 'ArrowRight' })
    expect(formatT(wrapper.emitted('commit')[1][0], TZ)).toBe('2026-12-29T16:00')
    // taken over by the browser part of the way: back to where it was
    fire('pointerdown', 254, 47)
    fire('pointermove', 214, 36)
    fire('pointercancel', 0, 0)
    expect(wrapper.emitted('preview').at(-1)).toEqual([null])
    expect(wrapper.emitted('commit')).toHaveLength(2)
    // Chrome doesn't heed touch-action on an SVG shape, so the touch itself says not to scroll
    const touch = new Event('touchstart', { bubbles: true, cancelable: true })
    moon.element.dispatchEvent(touch)
    expect(touch.defaultPrevented).toBe(true)
  })

  it("links to the tides nearest the page's place on the chosen date", async () => {
    const { default: SunEarthMoon } = await import('@/components/sky/SunEarthMoon.vue')
    const t = parseT('2026-11-17T10:00', TZ)
    wrapper = mount(SunEarthMoon, {
      props: { t, tz: TZ, now: sky.instant(t), place: PLACE },
      global: { plugins: [createPinia(), activeI18n()] }
    })
    const link = wrapper.findComponent({ name: 'NuxtLink' })
    expect(link.props('to')).toEqual({
      path: '/tides',
      query: {
        date: '2026-11-17',
        lat: String(PLACE.lat),
        lon: String(PLACE.lon),
        name: PLACE.name
      }
    })
  })
})
