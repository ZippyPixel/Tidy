<template>
  <!-- The page's time controls, as one object in three places (utils/timeDock): docked in the hero,
       a small bar at the foot of the screen once the page has moved on, and open at full size over
       whatever is being read. It is the same element throughout, reshaped on the way, so what is
       half typed, focused or being dragged survives. The day and its two arrows are in both sizes,
       so they travel from one to the other; the rest fades. The slot keeps its room in the hero.

       It is always the night's own glass: it belongs to the sky, whatever it floats over. -->
  <div ref="slot" data-time-slot class="relative w-full">
    <section
      ref="shell"
      data-time-dock
      :data-mode="mode"
      :data-morphing="morphing ? '' : undefined"
      :aria-label="$t('sky.bar.label')"
      class="z-20 border border-foreground/10 text-card-foreground backdrop-blur-xl transition-[background-color,box-shadow] duration-300 ease-standard motion-reduce:transition-none"
      :class="shellClass"
      @pointerdown="pressed = true"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <button
        v-if="mode === 'open' && !morphing"
        type="button"
        data-time-fold
        :aria-label="$t('sky.bar.shrink')"
        :title="$t('sky.bar.shrink')"
        class="absolute left-1/2 top-0 z-[1] flex h-7 w-16 -translate-x-1/2 items-center justify-center rounded-full text-muted-foreground outline-ring hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2"
        @click="fold({ focus: true })"
      >
        <AppIcon name="chevron-down" :size="20" :stroke-width="2" />
      </button>

      <div
        :id="barId"
        ref="big"
        :inert="mode === 'small' ? '' : undefined"
        class="w-[var(--dock-w)]"
        :class="bigClass"
      >
        <TimeBar
          ref="bar"
          v-bind="$attrs"
          :t="t"
          :tz="tz"
          :live="live"
          :folded="mode === 'small'"
          @commit="$emit('commit', $event)"
          @preview="$emit('preview', $event)"
          @live="$emit('live')"
          @calendar="onCalendar"
        />
      </div>

      <div
        ref="small"
        data-now
        :inert="mode === 'small' ? undefined : ''"
        class="h-[46px] w-max items-center px-px"
        :class="smallClass"
      >
        <button
          type="button"
          data-now-prev
          :aria-label="$t('sky.bar.previousDay')"
          :class="round"
          @click="$emit('commit', shiftDays(t, tz, -1))"
        >
          <AppIcon name="chevron-left" :size="18" :stroke-width="2" />
        </button>
        <button
          ref="opener"
          type="button"
          data-now-time
          aria-expanded="false"
          :aria-controls="barId"
          :title="$t('sky.hero.change')"
          class="flex h-11 items-center gap-2 whitespace-nowrap rounded-full pl-3 pr-2 text-sm font-semibold tabular-nums outline-ring hover:bg-foreground/[0.08] focus-visible:outline focus-visible:outline-2 max-[351px]:px-1.5 max-[351px]:text-[13px]"
          @click="open"
        >
          <span
            v-if="live"
            aria-hidden="true"
            class="size-2 flex-none rounded-full bg-primary [opacity:var(--rest,1)]"
          />
          <span class="whitespace-pre"
            ><span class="[opacity:var(--rest,1)]">{{ text.before }}</span
            ><span data-now-date class="relative inline-block origin-left"
              >{{ text.date
              }}<span
                v-if="morphing"
                aria-hidden="true"
                class="absolute left-full top-0 [opacity:var(--year,0)]"
                >{{ text.year }}</span
              ></span
            ><span data-now-clock class="inline-block [opacity:var(--rest,1)]">{{
              text.after
            }}</span></span
          >
          <span class="sr-only">. {{ $t('sky.hero.change') }}</span>
          <AppIcon
            name="chevron-up"
            :size="16"
            :stroke-width="2"
            class="flex-none text-muted-foreground [opacity:var(--rest,1)] max-[351px]:hidden"
          />
        </button>
        <button
          type="button"
          data-now-next
          :aria-label="$t('sky.bar.nextDay')"
          :class="round"
          @click="$emit('commit', shiftDays(t, tz, 1))"
        >
          <AppIcon name="chevron-right" :size="18" :stroke-width="2" />
        </button>
        <button
          v-if="!live"
          type="button"
          data-now-live
          :aria-label="$t('sky.bar.backToNow')"
          :title="$t('sky.bar.backToNow')"
          :class="[round, 'text-primary [opacity:var(--rest,1)]']"
          @click="backToNow"
        >
          <AppIcon name="rotate-ccw" :size="17" :stroke-width="2" />
        </button>
      </div>
    </section>
  </div>
</template>

<script>
import { useId } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import skyMixin from '@/mixins/skyMixin'
import { prefersReducedMotion } from '@/utils/astro'
import { shiftDays } from '@/utils/sky'
import {
  bigOpacity,
  bigPlace,
  dockLimits,
  dockMode,
  dockShape,
  smallOpacity
} from '@/utils/timeDock'
import TimeBar from './TimeBar.vue'

const SHRINK_MS = 440
const GROW_MS = 520
/** a wheel turn or a finger on the page this recently means the page is being scrolled by hand */
const BY_HAND_MS = 250
/** how long the page may take to find its place again after a phone is turned */
const TURNED_MS = 500

export default {
  name: 'TimeDock',
  components: { AppIcon, TimeBar },
  mixins: [skyMixin],
  // everything else TimeBar needs (now, sky, day, ahead, sunUp) goes straight to it
  inheritAttrs: false,
  props: {
    t: { type: Number, required: true },
    tz: { type: String, required: true },
    live: { type: Boolean, default: true }
  },
  emits: ['commit', 'preview', 'live'],
  setup() {
    return { barId: useId() }
  },
  data() {
    return {
      /** dock, small or open: where it is, or is on its way to */
      mode: 'dock',
      morphing: false,
      calendar: false,
      round:
        'flex size-11 max-[351px]:w-10 flex-none items-center justify-center rounded-full outline-ring hover:bg-foreground/[0.08] focus-visible:outline focus-visible:outline-2'
    }
  },
  computed: {
    /** the small bar's words, with the day on its own because it travels, and the year that the
        big bar's date (TimeBar) goes on with */
    text() {
      const day = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }
      const full = this.skyDate(this.t, this.tz, day)
      const date = full.replace(/[\s,]*\p{Nd}{4}$/u, '')
      const time = this.skyClock(this.t, this.tz)
      const [before, after] = this.$t('sky.hero.when', { date: '\n', time }).split('\n')
      return { before, date, after, year: full.slice(date.length) }
    },
    shellClass() {
      const shape = this.mode === 'small' ? 'rounded-[24px]' : 'rounded-card'
      if (this.mode === 'dock' && !this.morphing) return [shape, 'relative bg-night/60']
      const float =
        'fixed bg-night-lift/[0.94] shadow-[0_16px_48px_-12px_hsl(220_60%_2%/0.6),0_2px_8px_hsl(220_60%_2%/0.25)]'
      // on the way, every side is set from script
      if (this.morphing) return [shape, float, 'overflow-clip will-change-[width,height]']
      return [
        shape,
        float,
        'inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom)+var(--keyboard,0px))] mx-auto w-fit',
        this.mode === 'open' &&
          'pt-4 [@media(max-height:400px)]:max-h-[calc(100svh-5.5rem)] [@media(max-height:400px)]:overflow-y-auto [@media(max-height:400px)]:overscroll-contain'
      ]
    },
    // whichever is showing gives the bar its size. The big one waits laid out, because the room
    // kept for it in the hero is measured from it
    bigClass() {
      if (this.morphing) return 'absolute left-1/2 top-0 origin-top'
      return this.mode === 'small' ? 'invisible absolute bottom-0 left-0' : ''
    },
    smallClass() {
      if (this.morphing) return 'flex absolute left-1/2 top-0'
      return this.mode === 'small' ? 'flex' : 'hidden'
    }
  },
  mounted() {
    this.pressed = false
    this.typing = false
    this.typed = null
    this.byHand = -Infinity
    this.turned = -Infinity
    this.wide = window.innerWidth
    this.bigness = 1
    this.pad = 0
    this.scroll = window.scrollY
    window.addEventListener('scroll', this.onScroll, { passive: true })
    window.addEventListener('wheel', this.onHand, { passive: true })
    window.addEventListener('touchmove', this.onHand, { passive: true })
    window.addEventListener('resize', this.onResize)
    // capture: this has to see the calendar as it was before the same press closes it
    window.addEventListener('pointerdown', this.onPressAnywhere, true)
    window.addEventListener('pointerup', this.onRelease, true)
    window.addEventListener('pointercancel', this.onRelease, true)
    window.addEventListener('keydown', this.onKey)
    window.visualViewport?.addEventListener('resize', this.onKeyboard)
    this.fit()
    if (typeof ResizeObserver !== 'undefined') {
      this.sizes = new ResizeObserver(this.fit)
      this.sizes.observe(this.$refs.slot)
      this.sizes.observe(this.$refs.big)
    }
    // a page that opens part of the way down opens with the small bar, not on its way there
    this.settle({ instant: true })
  },
  beforeUnmount() {
    cancelAnimationFrame(this.frame)
    this.sizes?.disconnect()
    window.removeEventListener('scroll', this.onScroll)
    window.removeEventListener('wheel', this.onHand)
    window.removeEventListener('touchmove', this.onHand)
    window.removeEventListener('resize', this.onResize)
    window.removeEventListener('pointerdown', this.onPressAnywhere, true)
    window.removeEventListener('pointerup', this.onRelease, true)
    window.removeEventListener('pointercancel', this.onRelease, true)
    window.removeEventListener('keydown', this.onKey)
    window.visualViewport?.removeEventListener('resize', this.onKeyboard)
  },
  methods: {
    shiftDays,

    // ---- when: scrolling, pressing elsewhere, keys ----

    /** put the bar where it belongs for the scroll position and what is being done with it.
        Scrolling never changes the time, so a half-typed one is dropped, not applied */
    settle(options) {
      const next = dockMode({
        mode: this.mode,
        scroll: this.scroll,
        limits: this.limits,
        opened: this.opened,
        held: this.held()
      })
      if (next === this.mode) return
      this.$refs.bar.dropTyped()
      this.go(next, options)
    },
    /** a drag, or typing: focusing a field on a phone scrolls the page to it, which is not the
        reader moving on. Scrolling by hand while typing is */
    held() {
      return this.pressed || (this.typing && performance.now() - this.byHand > BY_HAND_MS)
    },
    onScroll() {
      // an open sheet freezes the page on an iPhone by taking its scrolling away: it reads as
      // the top of the page for as long as that lasts
      if (document.body.style.position === 'fixed') return
      this.scroll = window.scrollY
      if (performance.now() - this.turned < TURNED_MS) this.opened = this.scroll
      this.settle()
    },
    onHand(event) {
      if (!this.$refs.shell?.contains(event.target)) this.byHand = performance.now()
    },
    onPressAnywhere(event) {
      if (this.mode !== 'open' || event.button > 0) return
      // with the calendar open, a press outside the bar is in the calendar or closes it: either
      // way the bar stays. The press itself goes through to whatever is under it
      if (this.calendar || this.$refs.shell.contains(event.target)) return
      // a finger pressed here may be about to scroll, and only a press applies a half-typed time
      this.typed = this.$refs.bar.dropTyped()
      this.fold()
    },
    onRelease(event) {
      const typed = this.typed
      this.typed = null
      // cancelled: the browser took the finger over to scroll the page
      if (typed && event.type === 'pointerup') this.$refs.bar.applyTyped(typed)
      if (!this.pressed) return
      this.pressed = false
      // it was held through whatever scrolling happened meanwhile
      this.opened = this.scroll
      this.settle()
    },
    onKey(event) {
      if (event.key !== 'Escape' || this.mode !== 'open') return
      if (this.calendar || event.defaultPrevented) return
      this.fold({ focus: true })
    },
    onFocusIn(event) {
      this.typing = event.target.matches('input')
    },
    onFocusOut(event) {
      const to = event.relatedTarget
      if (this.typing && !to?.matches?.('input')) {
        this.typing = false
        this.opened = this.scroll
        this.onKeyboard()
      }
      // tabbed past the end of it: the reader has moved on
      if (this.mode === 'open' && to && !this.calendar && !this.$refs.shell.contains(to))
        this.fold()
    },
    onCalendar(open) {
      this.calendar = open
      if (!open) this.opened = this.scroll
    },
    /** keep an open bar above a phone's keyboard, which covers the foot of the screen */
    onKeyboard() {
      const view = window.visualViewport
      const covered =
        this.typing && view && view.scale === 1
          ? Math.max(0, window.innerHeight - view.height - view.offsetTop)
          : 0
      this.$refs.shell?.style.setProperty('--keyboard', `${Math.round(covered)}px`)
    },
    onResize() {
      this.scroll = window.scrollY
      this.fit()
      this.onKeyboard()
      // only a new width lays the page out again: a phone's address bar changes the height in the
      // middle of a scroll, and that is still the same scroll
      const turned = window.innerWidth !== this.wide
      if (turned) {
        this.wide = window.innerWidth
        this.turned = performance.now()
        this.opened = this.scroll
      }
      this.settle({ instant: turned })
    },

    open() {
      this.opened = this.scroll
      this.go('open', { focus: true })
    },
    fold(options) {
      if (this.mode === 'open') this.go('small', options)
    },
    backToNow() {
      this.$emit('live')
      // the button goes once it's pressed; whoever got to it by keyboard stays here
      this.focusOn('small')
    },

    // ---- where: the slot in the page ----

    /** the slot keeps the docked bar's room, and both follow the page's width */
    fit() {
      const { slot, shell, big } = this.$refs
      if (!slot) return
      shell.style.setProperty('--dock-w', `${slot.clientWidth - 2}px`)
      const height = big.offsetHeight + 2
      slot.style.height = this.mode === 'dock' && !this.morphing ? '' : `${height}px`
      if (document.body.style.position === 'fixed') return
      const top = slot.getBoundingClientRect().top + window.scrollY
      this.limits = dockLimits({ top, height, view: window.innerHeight })
    },

    // ---- how: from the shape it has to the one it gets ----

    shapeOf(el, pad) {
      const r = el.getBoundingClientRect()
      return {
        pad,
        cx: r.left + r.width / 2,
        bottom: r.bottom,
        w: r.width,
        h: r.height,
        r: parseFloat(getComputedStyle(this.$refs.shell).borderTopLeftRadius) || 0
      }
    },
    async go(mode, { focus = false, instant = false } = {}) {
      const { shell, slot, big } = this.$refs
      const within = shell.contains(document.activeElement)
      // leaving a half-typed time applies it, as leaving the field does
      if (within) document.activeElement.blur()
      const focused = focus || within || this.calendar
      let from = this.shapeOf(shell, this.pad)
      let startAt = this.bigness
      cancelAnimationFrame(this.frame)
      slot.style.height = `${big.offsetHeight + 2}px`
      this.mode = mode
      this.morphing = false
      this.release()
      const turn = (this.turn = (this.turn ?? 0) + 1)
      await this.$nextTick()
      if (turn !== this.turn || !this.$refs.shell) return
      if (focused) this.focusOn(mode)
      const endAt = mode === 'small' ? 0 : 1
      const to = this.shapeOf(
        shell,
        mode === 'open' ? parseFloat(getComputedStyle(shell).paddingTop) : 0
      )
      if (instant || prefersReducedMotion()) {
        this.bigness = endAt
        this.pad = to.pad
        this.fit()
        return
      }
      // after a jump down the page the dock is far off: come in from just below, don't fly in
      const jumped = from.bottom < 0 || from.bottom - from.h > window.innerHeight
      if (jumped) {
        from = { ...to, bottom: to.bottom + 16 }
        startAt = endAt
      }
      const ms = endAt < startAt ? SHRINK_MS : GROW_MS
      this.morphing = true
      await this.$nextTick()
      if (turn !== this.turn || !this.$refs.shell) return
      this.shared = this.findShared()
      const began = performance.now()
      const step = (now) => {
        const p = Math.max(0, Math.min(1, (now - began) / ms))
        // the dock moves with the page, so aim at where it is by now
        const aim = mode === 'dock' ? { ...this.shapeOf(slot, 0), r: to.r } : to
        const f = 1 - (1 - p) ** 3
        this.bigness = startAt + (endAt - startAt) * f
        this.shape(dockShape(from, aim, p))
        shell.style.opacity = jumped ? f.toFixed(3) : ''
        if (p < 1) this.frame = requestAnimationFrame(step)
        else {
          this.morphing = false
          this.release()
          this.$nextTick(this.fit)
        }
      }
      step(began)
    },
    /** what is in both sizes, and where in each: from the middle of its top edge, px. The day
        comes first in both, so with their top edges together it hardly moves up or down */
    findShared() {
      const { big, small } = this.$refs
      const place = (el, box, side) => {
        const r = el.getBoundingClientRect()
        const b = box.getBoundingClientRect()
        return {
          x: r.left + r.width * side - (b.left + b.width / 2),
          y: r.top + r.height / 2 - b.top
        }
      }
      const type = (el) => parseFloat(getComputedStyle(el).fontSize) || 1
      return [
        ['[data-prev-day]', '[data-now-prev]', 0.5],
        ['[data-date-text]', '[data-now-date]', 0],
        ['[data-next-day]', '[data-now-next]', 0.5]
      ].map(([inBig, inSmall, side]) => {
        const there = big.querySelector(inBig)
        const el = small.querySelector(inSmall)
        // seen once, not twice: the small bar's stands in for both on the way
        there.style.visibility = 'hidden'
        return {
          el,
          there,
          big: place(there, big, side),
          small: place(el, small, side),
          scale: side ? 1 : type(there) / type(el),
          after: side ? null : el.nextElementSibling,
          width: el.offsetWidth
        }
      })
    },
    shape({ cx, bottom, w, h, r, pad }) {
      const { shell, big, small } = this.$refs
      const b = this.bigness
      this.pad = pad
      const k = w / (big.offsetWidth + 2)
      Object.assign(shell.style, {
        left: `${(cx - w / 2).toFixed(2)}px`,
        top: `${(bottom - h).toFixed(2)}px`,
        width: `${w.toFixed(2)}px`,
        height: `${h.toFixed(2)}px`,
        borderRadius: `${r.toFixed(2)}px`
      })
      big.style.opacity = bigOpacity(b).toFixed(3)
      big.style.transform = `translate(-50%, ${pad.toFixed(2)}px) scale(${k.toFixed(4)})`
      small.style.transform = 'translateX(-50%)'
      small.style.setProperty('--rest', smallOpacity(b).toFixed(3))
      small.style.setProperty('--year', bigOpacity(b).toFixed(3))
      const there = bigPlace(b)
      for (const s of this.shared) {
        const x = (s.big.x * k - s.small.x) * there
        const y = (s.big.y * k + pad - s.small.y) * there
        const scale = 1 + (s.scale - 1) * b
        s.el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(
          2
        )}px) scale(${scale.toFixed(4)})`
        // the time keeps to the day's side
        if (s.after)
          s.after.style.transform = `translateX(${(x + (scale - 1) * s.width).toFixed(2)}px)`
      }
    },
    /** hand the shape back to the stylesheet */
    release() {
      const { shell, big, small } = this.$refs
      for (const key of ['left', 'top', 'width', 'height', 'borderRadius', 'opacity']) {
        shell.style[key] = ''
      }
      for (const el of [big, small]) el.style.opacity = el.style.transform = ''
      small.style.setProperty('--rest', '')
      small.style.setProperty('--year', '')
      for (const s of this.shared ?? []) {
        s.el.style.transform = s.there.style.visibility = ''
        if (s.after) s.after.style.transform = ''
      }
      this.shared = null
    },
    focusOn(mode) {
      const target =
        mode === 'small' ? this.$refs.opener : this.$refs.big.querySelector('[data-date]')
      target?.focus({ preventScroll: true })
    }
  }
}
</script>
