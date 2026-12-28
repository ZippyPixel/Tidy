import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import SkyNow from '@/components/sky/SkyNow.vue'
import { activeI18n } from '@/i18n'
import { parseT } from '@/utils/sky'

const TZ = 'Asia/Dhaka'
const BAR_HEIGHT = 300

// like the real one, it only reports when the target starts or stops intersecting the
// viewport (grown by the bottom rootMargin), not every time it moves
let observers
class ViewportObserver {
  constructor(callback, { rootMargin = '0px' } = {}) {
    this.callback = callback
    const sides = rootMargin.split(' ').map(parseFloat)
    this.below = sides[2] ?? sides[0]
    observers.push(this)
  }
  observe(el) {
    this.el = el
    this.check()
  }
  disconnect() {}
  check() {
    const rect = this.el.getBoundingClientRect()
    const isIntersecting = rect.bottom > 0 && rect.top < window.innerHeight + this.below
    if (isIntersecting === this.last) return
    this.last = isIntersecting
    this.callback([{ isIntersecting, boundingClientRect: rect }])
  }
}

describe('SkyNow', () => {
  let wrapper, bar
  /** put the time bar's top edge here, as one scroll jump */
  const jump = async (top) => {
    bar.getBoundingClientRect = () => ({ top, bottom: top + BAR_HEIGHT })
    observers.forEach((o) => o.check())
    await wrapper?.vm.$nextTick()
  }
  const shown = () => wrapper.find('[data-now]').exists()

  beforeEach(async () => {
    observers = []
    vi.stubGlobal('IntersectionObserver', ViewportObserver)
    bar = document.createElement('div')
    bar.setAttribute('data-time-bar', '')
    document.body.append(bar)
    // a phone: the time bar starts below the fold
    await jump(window.innerHeight + 50)
    wrapper = mount(SkyNow, {
      props: { t: parseT('2026-12-28T16:00', TZ), tz: TZ },
      global: { plugins: [activeI18n()], stubs: { transition: true } }
    })
  })
  afterEach(() => {
    wrapper.unmount()
    bar.remove()
    vi.unstubAllGlobals()
  })

  it('stays away while the time controls are still to come', () => {
    expect(shown()).toBe(false)
  })

  it('appears when the page jumps straight past the time controls', async () => {
    await jump(-2000)
    expect(shown()).toBe(true)
  })

  it('goes when the page jumps straight back to the top', async () => {
    await jump(100)
    await jump(-2000)
    expect(shown()).toBe(true)
    await jump(window.innerHeight + 50)
    expect(shown()).toBe(false)
  })
})
