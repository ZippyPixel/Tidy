import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import * as A from 'astronomy-engine'
import TimeDock from '@/components/sky/TimeDock.vue'
import { activeI18n } from '@/i18n'
import { createSky, dayStart, formatT, parseT } from '@/utils/sky'

const TZ = 'Asia/Dhaka'
const NOW = parseT('2026-11-16T15:48', TZ)
const sky = createSky(A, { name: 'Dhaka', lat: 23.817, lon: 90.417, tz: TZ })

// a 1440 × 900 screen: the dock ends 16px above the fold
const DOCK = { top: 720, height: 164 }
let wrapper, scroll

async function setup(props = {}, at = 0) {
  scroll = at
  const t = props.t ?? NOW
  const ds = dayStart(t, TZ)
  wrapper = mount(TimeDock, {
    attachTo: document.body,
    props: { t, tz: TZ, live: true, ...props },
    attrs: { now: NOW, sky, day: sky.day(ds), ahead: sky.ahead(ds) },
    global: { plugins: [createPinia(), activeI18n()] }
  })
  await flushPromises()
}
async function scrollTo(y) {
  scroll = y
  window.dispatchEvent(new Event('scroll'))
  await flushPromises()
}
async function press(target, type = 'pointerdown') {
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }))
  await flushPromises()
}
async function openIt() {
  await wrapper.get('[data-now-time]').trigger('click')
  await flushPromises()
}
async function typeHour(digits) {
  const hour = wrapper.get('[data-hour]')
  hour.element.focus()
  hour.element.value = digits
  await hour.trigger('input')
}
const mode = () => wrapper.get('[data-time-dock]').attributes('data-mode')
const focused = (name) => document.activeElement?.hasAttribute(name)
const commits = () => wrapper.emitted('commit')?.map(([t]) => formatT(t, TZ)) ?? []

beforeEach(() => {
  vi.stubGlobal('innerHeight', 900)
  // the calendar's popover watches where its button is
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  // motion is looked at in a browser; here each change is there at once
  vi.stubGlobal('matchMedia', (query) => ({
    matches: query.includes('reduced-motion') || query.includes('min-width'),
    addEventListener() {},
    removeEventListener() {}
  }))
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(DOCK.height - 2)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    const top = this.hasAttribute('data-time-slot') ? DOCK.top - scroll : 0
    return { left: 0, right: 1200, width: 1200, top, bottom: top + 100, height: 100 }
  })
})
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
  document.body.removeAttribute('style')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('TimeDock', () => {
  it('is in the page at the top, small once it is scrolled, and back at the top', async () => {
    await setup()
    expect(mode()).toBe('dock')
    await scrollTo(200)
    expect(mode()).toBe('small')
    // the hero keeps its room, so nothing in the page moves
    expect(wrapper.get('[data-time-slot]').element.style.height).toBe('164px')
    await scrollTo(0)
    expect(mode()).toBe('dock')
  })

  it('opens part of the way down the page as the small bar', async () => {
    await setup({}, 1800)
    expect(mode()).toBe('small')
  })

  // a phone: the dock starts below the fold, so one jump can go from before it to past it
  it('follows a jump straight past the dock from below the fold, and back', async () => {
    vi.stubGlobal('innerHeight', 600)
    await setup()
    expect(mode()).toBe('dock')
    await scrollTo(3000)
    expect(mode()).toBe('small')
    await scrollTo(0)
    expect(mode()).toBe('dock')
  })

  it('has only one of its two sizes to tab to or read out', async () => {
    await setup()
    const inert = (sel) => wrapper.get(sel).element.closest('[inert]') !== null
    expect([inert('[data-time-bar]'), inert('[data-now-time]')]).toEqual([false, true])
    await scrollTo(200)
    expect([inert('[data-time-bar]'), inert('[data-now-time]')]).toEqual([true, false])
    await openIt()
    expect([inert('[data-time-bar]'), inert('[data-now-time]')]).toEqual([false, true])
  })

  it('changes the day and goes back to now without opening', async () => {
    await setup({ live: false }, 1800)
    expect(wrapper.get('[data-now-time]').text()).toContain('Mon, Nov 16, 3:48 PM')
    await wrapper.get('[data-now-prev]').trigger('click')
    await wrapper.get('[data-now-next]').trigger('click')
    expect(commits()).toEqual(['2026-11-15T15:48', '2026-11-17T15:48'])
    await wrapper.get('[data-now-live]').trigger('click')
    expect(wrapper.emitted('live')).toHaveLength(1)
    // that button goes away, and focus must not go with it
    expect(focused('data-now-time')).toBe(true)
    expect(mode()).toBe('small')
  })

  it('opens from the small bar, and a press anywhere else shrinks it', async () => {
    await setup({}, 1800)
    await openIt()
    expect(mode()).toBe('open')
    expect(focused('data-date')).toBe(true)
    await press(wrapper.get('[data-slider]').element)
    await press(window, 'pointerup')
    expect(mode()).toBe('open')
    await press(document.body)
    expect(mode()).toBe('small')
  })

  it('shrinks when the page is scrolled on, not for a twitch', async () => {
    await setup({}, 1800)
    await openIt()
    await scrollTo(1815)
    expect(mode()).toBe('open')
    await scrollTo(1840)
    expect(mode()).toBe('small')
    await openIt()
    await scrollTo(0)
    expect(mode()).toBe('dock')
  })

  it('shrinks on Escape and from its own button, and gives focus back', async () => {
    await setup({}, 1800)
    await openIt()
    document.activeElement.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    )
    await flushPromises()
    expect(mode()).toBe('small')
    expect(focused('data-now-time')).toBe(true)
    await openIt()
    await wrapper.get('[data-time-fold]').trigger('click')
    await flushPromises()
    expect(mode()).toBe('small')
    expect(focused('data-now-time')).toBe(true)
  })

  it('shrinks when focus moves on past it', async () => {
    const next = document.createElement('button')
    document.body.append(next)
    await setup({}, 1800)
    await openIt()
    next.focus()
    await flushPromises()
    expect(mode()).toBe('small')
    expect(document.activeElement).toBe(next)
  })

  it('applies a half-typed time when a press elsewhere or Escape shrinks it', async () => {
    await setup({}, 1800)
    await openIt()
    await typeHour('1')
    expect(commits()).toEqual([])
    await press(document.body)
    expect(mode()).toBe('small')
    await press(document.body, 'pointerup')
    expect(commits()).toEqual(['2026-11-16T13:48'])
    await openIt()
    await typeHour('2')
    await wrapper.get('[data-hour]').trigger('keydown', { key: 'Escape' })
    expect(mode()).toBe('small')
    expect(commits()).toEqual(['2026-11-16T13:48', '2026-11-16T14:48'])
  })

  // scrolling never changes the time, not even by finishing one that is half typed
  it.each([
    ['open', 1800, 1900],
    ['in the hero', 0, 200]
  ])('drops a half-typed time when the page is scrolled on, %s', async (_, from, to) => {
    await setup({}, from)
    if (from) await openIt()
    await typeHour('1')
    document.body.dispatchEvent(new Event('wheel', { bubbles: true }))
    await scrollTo(to)
    expect(mode()).toBe('small')
    expect(commits()).toEqual([])
    expect(wrapper.get('[data-hour]').element.value).toBe('03')
  })

  // a finger's swipe begins as a press elsewhere, and is taken over once it scrolls
  it('drops a half-typed time when the press elsewhere turns out to be a swipe', async () => {
    await setup({}, 1800)
    await openIt()
    await typeHour('1')
    await press(document.body)
    expect(mode()).toBe('small')
    await press(document.body, 'pointercancel')
    await scrollTo(1950)
    expect(commits()).toEqual([])
    expect(wrapper.get('[data-hour]').element.value).toBe('03')
  })

  it('stays while its calendar is open: a press outside only closes that', async () => {
    await setup({}, 1800)
    await openIt()
    await wrapper.get('[data-date]').trigger('click')
    await flushPromises()
    await press(document.body)
    expect(mode()).toBe('open')
    // scrolling the page on closes both
    await scrollTo(2000)
    expect(mode()).toBe('small')
    expect(wrapper.get('[data-date]').attributes('aria-expanded')).toBe('false')
  })

  it('stays put through a drag and through a phone scrolling to the field being typed in', async () => {
    await setup({}, 1800)
    await openIt()
    await press(wrapper.get('[data-slider]').element)
    await scrollTo(1900)
    expect(mode()).toBe('open')
    await press(window, 'pointerup')
    expect(mode()).toBe('open')
    wrapper.get('[data-hour]').element.focus()
    await scrollTo(2100)
    expect(mode()).toBe('open')
    // scrolled by hand, though, the reader has moved on
    document.body.dispatchEvent(new Event('wheel', { bubbles: true }))
    await scrollTo(2200)
    expect(mode()).toBe('small')
  })

  it('stays open while the page finds its place after a turn, not through an address bar going', async () => {
    let now = 5000
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    await setup({}, 1800)
    await openIt()
    vi.stubGlobal('innerWidth', window.innerWidth + 400)
    window.dispatchEvent(new Event('resize'))
    await scrollTo(1650)
    expect(mode()).toBe('open')
    now += 1000
    // the same width with another height, half way through a scroll
    await scrollTo(1670)
    vi.stubGlobal('innerHeight', 960)
    window.dispatchEvent(new Event('resize'))
    await scrollTo(1690)
    expect(mode()).toBe('small')
  })

  it('ignores the page being frozen at the top while a sheet is open on an iPhone', async () => {
    await setup({}, 1800)
    await openIt()
    document.body.style.position = 'fixed'
    await scrollTo(0)
    expect(mode()).toBe('open')
    document.body.style.position = ''
    await scrollTo(1800)
    expect(mode()).toBe('open')
  })
})
