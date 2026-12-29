<template>
  <!-- The moon itself, in a square box the page's layout sizes. Dragging across it moves the date
       a day at a time (one lunation is one moon's width), so the only way to change its face is
       to change the time. -->
  <div
    ref="box"
    role="slider"
    tabindex="0"
    data-moon-3d
    :data-state="state"
    :aria-label="$t('sky.hero.moonAria')"
    aria-valuemin="0"
    aria-valuemax="29"
    :aria-valuenow="Math.min(29, Math.floor((phase / 360) * 29.53))"
    :aria-valuetext="valueText"
    class="group relative aspect-square cursor-grab touch-pan-y select-none rounded-full outline-ring focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 active:cursor-grabbing"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="cancel"
    @keydown="onKey"
  >
    <!-- before the maps arrive: the unlit moon. Without WebGL: the flat one, in the right phase -->
    <MoonDisc
      v-if="state !== 'ready'"
      :k="state === 'flat' ? lit : 0"
      :tilt="tilt"
      :north="view.north"
      class="absolute inset-[4.25%] size-[91.5%] [--moon-shadow:222_16%_9%]"
      :class="state === 'flat' ? '' : 'opacity-60'"
    />
    <canvas
      ref="canvas"
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 block size-full transition-opacity duration-700 ease-standard motion-reduce:transition-none"
      :class="state === 'ready' ? 'opacity-100' : 'opacity-0'"
    />
  </div>
</template>

<script>
import { prefersReducedMotion } from '@/utils/astro'
import { shiftDays } from '@/utils/sky'
import MoonDisc from './MoonDisc.vue'

const LUNATION_DAYS = 29.53
const KEY_DAYS = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: 7,
  PageDown: -7
}

export default {
  name: 'SkyMoon',
  components: { MoonDisc },
  props: {
    t: { type: Number, required: true },
    tz: { type: String, required: true },
    /** sky.moonView(t) */
    view: { type: Object, required: true },
    /** phase angle, lit fraction and the lit edge's bearing (sky.instant) */
    phase: { type: Number, required: true },
    lit: { type: Number, required: true },
    tilt: { type: Number, required: true },
    /** 0 in daylight … 1 at night: how clearly the stars show */
    darkness: { type: Number, default: 1 },
    valueText: { type: String, required: true },
    /** the canvas behind the moon that gets the stars (utils/moonScene), sized to its parent */
    backdrop: { type: Object, default: null }
  },
  emits: ['preview', 'commit'],
  data() {
    return { state: 'waiting' }
  },
  watch: {
    view() {
      this.scene?.set(this.view, this.darkness)
    }
  },
  mounted() {
    this.start()
  },
  beforeUnmount() {
    this.gone = true
    this.sizes?.disconnect()
    this.sight?.disconnect()
    this.scene?.dispose()
    this.scene = null
  },
  methods: {
    async start() {
      try {
        const [{ createMoonScene, supportsWebGL }, stars] = await Promise.all([
          import('@/utils/moonScene'),
          fetch('/sky-stars.json')
            .then((r) => (r.ok ? r.json() : []))
            .catch(() => [])
        ])
        if (this.gone) return
        if (!supportsWebGL()) throw new Error('no WebGL')
        this.scene = createMoonScene({
          moonCanvas: this.$refs.canvas,
          starCanvas: this.backdrop,
          stars,
          still: prefersReducedMotion(),
          onLost: () => {
            this.state = 'flat'
          }
        })
        this.measure()
        this.scene.set(this.view, this.darkness)
        this.sizes = new ResizeObserver(this.measure)
        this.sizes.observe(this.$refs.box)
        if (this.backdrop) this.sizes.observe(this.backdrop.parentElement)
        // no frames while the hero is off screen
        this.sight = new IntersectionObserver((entries) =>
          this.scene?.setVisible(entries[entries.length - 1].isIntersecting)
        )
        this.sight.observe(this.backdrop?.parentElement ?? this.$refs.box)
        await this.scene.load()
        if (!this.gone && this.state === 'waiting') this.state = 'ready'
      } catch {
        this.scene?.dispose()
        this.scene = null
        if (!this.gone) this.state = 'flat'
      }
    },
    measure() {
      if (!this.scene || !this.$refs.box) return
      const box = this.$refs.box.getBoundingClientRect()
      const back = this.backdrop?.parentElement.getBoundingClientRect() ?? box
      if (!box.width || !back.width) return
      const next = {
        size: Math.round(box.width),
        width: Math.round(back.width),
        height: Math.round(back.height),
        x: Math.round(box.left - back.left + box.width / 2),
        y: Math.round(box.top - back.top + box.height / 2)
      }
      const key = JSON.stringify(next)
      if (key === this.measured) return
      this.measured = key
      this.scene.resize(next)
    },
    down(event) {
      if (event.button !== undefined && event.button !== 0) return
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // a synthetic event has no pointer to capture
      }
      this.drag = {
        x: event.clientX,
        t: this.t,
        width: event.currentTarget.getBoundingClientRect().width || 1,
        days: 0,
        previewed: false
      }
    },
    move(event) {
      if (!this.drag) return
      const { x, t, width } = this.drag
      const days = Math.round(((event.clientX - x) / width) * LUNATION_DAYS)
      if (days === this.drag.days) return
      this.drag.days = days
      this.drag.previewed = true
      this.$emit('preview', shiftDays(t, this.tz, days))
    },
    up() {
      const drag = this.drag
      this.drag = null
      // also when it is back on the day it started from: the commit is what ends the preview
      if (drag?.previewed) this.$emit('commit', shiftDays(drag.t, this.tz, drag.days))
    },
    /** the browser took the finger over to scroll the page: the date goes back */
    cancel() {
      if (this.drag?.previewed) this.$emit('preview', null)
      this.drag = null
    },
    onKey(event) {
      const days = KEY_DAYS[event.key]
      if (!days) return
      event.preventDefault()
      this.$emit('commit', shiftDays(this.t, this.tz, days))
    }
  }
}
</script>
