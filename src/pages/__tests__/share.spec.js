import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'

import SharePage from '@/pages/share.vue'
import { activeI18n } from '@/i18n'
import useShareStore from '@/stores/share'
import useTidesStore from '@/stores/tides'
import useWeatherStore from '@/stores/weather'
import { presetLayout } from '@/utils/share/shareGrid'
import fixture from '@/utils/__tests__/fixtures/weatherapi-forecast.json'

vi.mock('@/utils/share/capture', () => ({
  captureCard: vi.fn(async () => new Blob(['png'], { type: 'image/png' })),
  paintSvg: vi.fn(async () => 'data:image/png;base64,AA=='),
  cardFontCss: vi.fn(async () => '')
}))

// ≥ md or not: the page picks its surfaces and actions from this one query
const wide = ref(true)
vi.mock('@vueuse/core', async (importOriginal) => ({
  ...(await importOriginal()),
  useMediaQuery: () => wide
}))

const i18n = activeI18n()
const NOW = fixture.location.localtime_epoch * 1000
const realNow = Date.now
const mounted = []

async function setup({ phone = false, m = 'today' } = {}) {
  wide.value = !phone
  const pinia = createPinia()
  setActivePinia(pinia)
  const weather = useWeatherStore()
  await weather.setValues(fixture)
  weather.awaitingLocation = false
  useTidesStore().loadNearest = vi.fn()
  globalThis.useRuntimeConfig = () => ({ public: { siteUrl: 'https://tidy.example' } })
  const router = { back: vi.fn(), push: vi.fn() }
  const wrapper = mount(SharePage, {
    global: {
      plugins: [pinia, i18n],
      mocks: { $route: { path: '/share', query: { m } }, $router: router }
    },
    attachTo: document.body
  })
  mounted.push(wrapper)
  await flushPromises()
  return { wrapper, store: useShareStore(), router }
}

const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text().trim() === text)
const tile = (wrapper, id) => wrapper.find(`.share-col-left [data-add="${id}"]`)
const widgets = (wrapper) =>
  wrapper.findAll('.share-card-wrap [data-wid]').map((w) => w.attributes('data-wid'))
const toast = (wrapper) => wrapper.find('.share-toast')
// a pointer click (detail 1); a keyboard "click" has detail 0
const tap = async (wrapper, el) => {
  el.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  await wrapper.vm.$nextTick()
}

beforeEach(() => {
  Date.now = () => NOW
  global.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ station: null }) }))
  globalThis.$fetch = vi.fn(async () => ({ station: null }))
  URL.createObjectURL = vi.fn(() => 'blob:card')
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  while (mounted.length) {
    const w = mounted.pop()
    if (w.vm) w.unmount()
  }
  Date.now = realNow
  delete navigator.share
  delete navigator.canShare
  delete globalThis.useRuntimeConfig
  document.body.innerHTML = ''
})

describe('share page', () => {
  it('opens on the moment from the route, with that preset on the card', async () => {
    const { wrapper } = await setup({ m: 'beach' })
    expect(wrapper.find('h1').text()).toBe('Share the tide')
    expect(widgets(wrapper)).toEqual(presetLayout('beach', 'story').map((o) => o.id))
    expect(button(wrapper, 'Beach day').attributes('aria-pressed')).toBe('true')
  })

  it('falls back to Today for an unknown moment', async () => {
    const { wrapper } = await setup({ m: 'nope' })
    expect(wrapper.find('h1').text()).toBe('Share today')
  })

  it('keeps the edits for the visit, and starts over for another moment', async () => {
    const { wrapper, store } = await setup()
    await tile(wrapper, 'golden').trigger('click')
    expect(store.layouts.story.some((o) => o.id === 'golden')).toBe(true)
    mounted.pop().unmount()
    store.start('today')
    expect(store.layouts.story.some((o) => o.id === 'golden')).toBe(true)
    store.start('sky')
    expect(store.layouts).toEqual({})
  })

  it('adds a tile at the first free spot with Undo, and the moment chip lets go', async () => {
    const { wrapper } = await setup()
    await tile(wrapper, 'golden').trigger('click')
    expect(widgets(wrapper)).toContain('golden')
    expect(toast(wrapper).text()).toContain('Added Golden hour')
    expect(tile(wrapper, 'golden').attributes('aria-pressed')).toBe('true')
    expect(button(wrapper, 'Today').attributes('aria-pressed')).toBe('false')
    await button(wrapper, 'Undo').trigger('click')
    expect(widgets(wrapper)).not.toContain('golden')
    expect(button(wrapper, 'Today').attributes('aria-pressed')).toBe('true')
  })

  it('takes a ticked tile off with Undo', async () => {
    const { wrapper } = await setup()
    expect(tile(wrapper, 'uv').attributes('aria-label')).toBe(
      'UV index, 2 by 1, on the card. Activate to remove'
    )
    await tile(wrapper, 'uv').trigger('click')
    expect(widgets(wrapper)).not.toContain('uv')
    expect(toast(wrapper).text()).toContain('Removed UV index')
    await button(wrapper, 'Undo').trigger('click')
    expect(widgets(wrapper)).toContain('uv')
  })

  it('says when there is no room', async () => {
    const { wrapper } = await setup()
    await button(wrapper, 'Square').trigger('click')
    // the square's Today preset leaves no 2×2 free
    await tile(wrapper, 'wear').trigger('click')
    expect(toast(wrapper).text()).toContain('No room for What to wear. Remove a widget first.')
    expect(widgets(wrapper)).not.toContain('wear')
  })

  it('clears the card with Undo, and shows the empty state', async () => {
    const { wrapper } = await setup()
    await button(wrapper, 'Clear card').trigger('click')
    expect(widgets(wrapper)).toEqual([])
    expect(wrapper.text()).toContain('Drag widgets here')
    await button(wrapper, 'Undo').trigger('click')
    expect(widgets(wrapper).length).toBeGreaterThan(0)
  })

  it('carries an edited layout to a new size, and keeps each size its own', async () => {
    const { wrapper, store } = await setup()
    await tile(wrapper, 'uv').trigger('click')
    await button(wrapper, 'Post').trigger('click')
    expect(store.layouts.post.some((o) => o.id === 'uv')).toBe(false)
    expect(store.layouts.post.some((o) => o.id === 'temp')).toBe(true)
    await button(wrapper, 'Story').trigger('click')
    expect(store.layouts.story.some((o) => o.id === 'uv')).toBe(false)
  })

  it('Location Off takes the place off every layout and out of the link', async () => {
    const { wrapper } = await setup()
    expect(wrapper.vm.url).toContain('lat=23.82&lon=90.42&name=Joar+Sahara')
    await button(wrapper, 'Off').trigger('click')
    expect(widgets(wrapper)).not.toContain('place')
    expect(tile(wrapper, 'place').attributes('disabled')).toBeDefined()
    expect(wrapper.vm.url).toBe('https://tidy.example/?d=2026-11-06&from=share&m=today')
    await button(wrapper, 'Post').trigger('click')
    expect(widgets(wrapper)).not.toContain('place')
    await button(wrapper, 'City').trigger('click')
    expect(widgets(wrapper)).toContain('place')
  })

  it('links to the place, rounded for a region', async () => {
    const { wrapper } = await setup()
    await button(wrapper, 'Region').trigger('click')
    expect(wrapper.vm.url).toContain('lat=23.8&lon=90.4&country=Bangladesh')
    expect(wrapper.vm.url).not.toContain('name=')
  })

  it('a click on a widget selects nothing: it wiggles and says how to move it', async () => {
    const { wrapper } = await setup()
    const wind = wrapper.find('.share-card-wrap [data-wid="wind"]')
    await tap(wrapper, wind)
    expect(toast(wrapper).text()).toBe('Drag to move. Drop on the trash to remove.')
    expect(wind.attributes('style')).toContain('share-nudge')
    expect(wrapper.findAll('[aria-selected="true"][data-wid]')).toHaveLength(0)
  })

  it('never draws a ×, a ring or an outline on a widget', async () => {
    const { wrapper } = await setup()
    await tap(wrapper, wrapper.find('.share-card-wrap [data-wid="uv"]'))
    for (const w of wrapper.findAll('.share-card-wrap [data-wid]')) {
      expect(w.text()).not.toContain('×')
      expect(w.attributes('style')).not.toMatch(/outline|box-shadow/)
    }
  })

  it('arrow keys move a widget with the push rules; Delete removes it', async () => {
    const { wrapper, store } = await setup()
    const wind = () => wrapper.find('.share-card-wrap [data-wid="wind"]')
    // Today story: wind 0 6, visibility 2 6 → one step right is free
    await wind().trigger('keydown', { key: 'ArrowRight' })
    expect(store.layouts.story.find((o) => o.id === 'wind')).toEqual({ id: 'wind', x: 1, y: 6 })
    expect(wrapper.find('[aria-live="polite"]').text()).toBe('Moved Wind, column 2, row 7')
    // one more: visibility is in the way and gets pushed
    await wind().trigger('keydown', { key: 'ArrowRight' })
    expect(store.layouts.story.find((o) => o.id === 'wind')).toEqual({ id: 'wind', x: 2, y: 6 })
    expect(store.layouts.story.some((o) => o.id === 'visibility')).toBe(true)
    await wind().trigger('keydown', { key: 'Delete' })
    expect(widgets(wrapper)).not.toContain('wind')
    expect(toast(wrapper).text()).toContain('Removed Wind')
  })

  it('Enter on a widget says how to move it, and selects nothing', async () => {
    const { wrapper } = await setup()
    await wrapper.find('.share-card-wrap [data-wid="uv"]').trigger('keydown', { key: 'Enter' })
    expect(toast(wrapper).text()).toBe('Arrow keys move it. Delete removes it.')
  })

  it('a drop on the trash removes the widget, with Undo', async () => {
    const { wrapper } = await setup()
    wrapper.vm.finishDrag({ id: 'aqi', from: 'card', trash: true, over: true })
    await wrapper.vm.$nextTick()
    expect(widgets(wrapper)).not.toContain('aqi')
    await button(wrapper, 'Undo').trigger('click')
    expect(widgets(wrapper)).toContain('aqi')
  })

  it('choosing Photo opens the picker, and cancelling it changes nothing', async () => {
    const { wrapper, store } = await setup()
    const click = vi.spyOn(wrapper.vm.$refs.file, 'click')
    await wrapper
      .findAll('[role="radio"]')
      .find((r) => r.text().includes('Photo'))
      .trigger('click')
    expect(click).toHaveBeenCalled()
    await wrapper.vm.$refs.file.dispatchEvent(new Event('change'))
    expect(store.look).toBe('sky')
  })

  it('downloads and copies on md+', async () => {
    const { wrapper } = await setup()
    const actions = wrapper.find('.share-top')
    expect(actions.find('.share-btn-primary').text()).toBe('Download PNG')
    expect(actions.find('.share-btn-secondary').text()).toBe('Copy image')
  })

  // The header's actions are server-rendered and only shown at md+ (CSS); the server can't
  // match the media query, so they must not depend on it or a computer hydrates a mismatch.
  it('renders the md+ actions in the header whatever the media query says', async () => {
    const { wrapper } = await setup({ phone: true })
    const actions = wrapper.find('.share-top')
    expect(actions.find('.share-btn-primary').text()).toBe('Download PNG')
    expect(actions.find('.share-btn-secondary').text()).toBe('Copy image')
  })

  it('shares the PNG with the text and the link on a phone', async () => {
    navigator.canShare = () => true
    navigator.share = vi.fn(async () => {})
    const { wrapper } = await setup({ phone: true })
    const primary = wrapper.find('.share-foot .share-btn-primary')
    expect(primary.text()).toBe('Share')
    await primary.trigger('click')
    await flushPromises()
    const [{ files, text }] = navigator.share.mock.calls[0]
    expect(files[0].name).toBe('tidy-joar-sahara-2026-11-06.png')
    expect(text).toContain("Today's weather in Joar Sahara, made with TIDY.")
    expect(text).toContain('See yours: https://tidy.example/?')
    expect(wrapper.find('.share-done').text()).toContain('Your card is on its way')
    expect(wrapper.find('.share-done').text()).toContain('Keep editing')
  })

  it('does nothing when the share is cancelled', async () => {
    navigator.canShare = () => true
    navigator.share = vi.fn(async () => {
      throw Object.assign(new Error('cancel'), { name: 'AbortError' })
    })
    const { wrapper } = await setup({ phone: true })
    await wrapper.find('.share-foot .share-btn-primary').trigger('click')
    await flushPromises()
    expect(wrapper.find('.share-done').exists()).toBe(false)
    expect(wrapper.find('.share-message').exists()).toBe(false)
  })

  it('saves instead when the phone cannot share files', async () => {
    const { wrapper } = await setup({ phone: true })
    expect(wrapper.find('.share-foot .share-btn-primary').text()).toBe('Save image')
  })

  it('goes back to where Share was opened, or home when opened directly', async () => {
    const { wrapper, router } = await setup()
    await wrapper.find('.share-back').trigger('click')
    expect(router.push).toHaveBeenCalledWith('/')
    window.history.replaceState({ back: '/tides' }, '')
    await wrapper.find('.share-back').trigger('click')
    expect(router.back).toHaveBeenCalled()
    window.history.replaceState(null, '')
  })
})
