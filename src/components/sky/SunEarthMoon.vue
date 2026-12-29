<template>
  <!-- Space, so it is dark in both themes. Seen from above the north pole, sunlight from the left,
       the moon on its orbit at its phase angle (anticlockwise from new); the arc at Earth is the
       Sun–Earth–Moon angle. Dragging the moon round its orbit changes the date. -->
  <SkySection
    data-geo-section
    night
    :title="$t('sky.geo.title')"
    inner-class="grid gap-x-10 gap-y-10 lg:grid-cols-12 lg:items-center"
  >
    <template #heading="{ titleId }">
      <SkyHeading
        :id="titleId"
        :title="$t('sky.geo.title')"
        :line="$t('sky.geo.note')"
        class="sky-reveal lg:col-span-12"
      />
    </template>

    <div class="sky-reveal -mx-2 lg:col-span-7">
      <svg
        ref="diagram"
        viewBox="0 0 360 232"
        role="img"
        :aria-label="aria"
        class="block w-full overflow-visible"
      >
        <defs>
          <radialGradient :id="glowId">
            <stop offset="0.55" stop-color="hsl(var(--sun))" stop-opacity="0.35" />
            <stop offset="1" stop-color="hsl(var(--sun))" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="8" cy="116" r="62" :fill="`url(#${glowId})`" />
        <circle cx="8" cy="116" r="30" class="fill-sun" />
        <!-- sunlight: everything is lit from the left -->
        <line
          v-for="ry in [76, 96, 136, 156]"
          :key="ry"
          x1="58"
          :y1="ry"
          x2="150"
          :y2="ry"
          stroke-dasharray="1 5"
          stroke-linecap="round"
          class="stroke-sun/50"
          stroke-width="1.25"
        />
        <text x="10" y="166" class="fill-foreground text-[12px] font-medium md:text-[10px]">
          {{ $t('sky.sun.title') }}
        </text>
        <text
          x="10"
          y="179"
          data-sun-distance
          class="fill-muted-foreground text-[11px] md:text-[8.5px]"
        >
          {{ sunDistance }}
        </text>
        <circle
          :cx="EX"
          :cy="EY"
          :r="ORBIT"
          fill="none"
          class="stroke-chart-grid"
          stroke-width="1.5"
        />
        <template v-for="o in orbitMarks" :key="o.key">
          <circle :cx="o.x" :cy="o.y" r="2.5" class="fill-horizon" />
          <text
            :x="o.tx"
            :y="o.ty"
            :text-anchor="o.anchor"
            class="fill-muted-foreground text-[11px] md:text-[8.5px]"
          >
            {{ o.label }}
          </text>
        </template>
        <line
          :x1="EX"
          :y1="EY"
          x2="44"
          :y2="EY"
          class="stroke-sun-arc"
          stroke-width="1.5"
          stroke-dasharray="4 4"
        />
        <line
          :x1="EX"
          :y1="EY"
          :x2="moon[0]"
          :y2="moon[1]"
          class="stroke-moon-arc"
          stroke-width="1.5"
        />
        <path :d="`${arc} L${EX},${EY} Z`" class="fill-primary/[0.14]" />
        <path :d="arc" fill="none" class="stroke-primary" stroke-width="2" stroke-linecap="round" />
        <circle :cx="EX" :cy="EY" r="14" class="fill-moon-shadow" />
        <path :d="`M${EX},${EY - 14} A14,14 0 0 0 ${EX},${EY + 14} Z`" class="fill-primary" />
        <text
          :x="EX"
          y="146"
          text-anchor="middle"
          class="fill-foreground text-[12px] font-medium md:text-[10px]"
        >
          {{ $t('sky.geo.earth') }}
        </text>
        <circle :cx="moon[0]" :cy="moon[1]" r="11" class="fill-card" />
        <circle :cx="moon[0]" :cy="moon[1]" r="9" class="fill-moon-shadow" />
        <path
          :d="`M${moon[0]},${(moon[1] - 9).toFixed(1)} A9,9 0 0 0 ${moon[0]},${(
            moon[1] + 9
          ).toFixed(1)} Z`"
          class="fill-moon-lit"
        />
        <circle
          :cx="moon[0]"
          :cy="moon[1]"
          r="9"
          fill="none"
          class="stroke-moon-arc"
          stroke-width="1"
        />
        <text
          :x="moonLabel.x"
          :y="moonLabel.y"
          :text-anchor="moonLabel.anchor"
          class="fill-foreground text-[12px] font-medium md:text-[10px]"
        >
          {{ $t('sky.moon.title') }}
        </text>
        <text
          :x="angleAt[0]"
          :y="angleAt[1]"
          text-anchor="middle"
          data-angle
          class="fill-primary text-[14px] font-semibold tabular-nums md:text-[12px]"
        >
          {{ skyDegrees(Math.round(now.elongation)) }}
        </text>
        <!-- a hand-sized target over the small moon. Chrome doesn't heed touch-action on an SVG
             shape, so the touch itself has to say that it isn't for scrolling -->
        <circle
          v-if="sky"
          ref="handle"
          :cx="moon[0]"
          :cy="moon[1]"
          r="22"
          role="slider"
          tabindex="0"
          data-orbit-moon
          :aria-label="$t('sky.geo.moonAria')"
          aria-valuemin="0"
          aria-valuemax="359"
          :aria-valuenow="Math.round(phase) % 360"
          :aria-valuetext="valueText"
          class="cursor-grab touch-none fill-transparent outline-none focus-visible:stroke-ring focus-visible:[stroke-width:1.5] active:cursor-grabbing"
          @pointerdown="down"
          @pointermove="move"
          @pointerup="up"
          @pointercancel="cancel"
          @touchstart.prevent
          @keydown="onKey"
        />
      </svg>
      <p v-if="sky" class="mt-2 px-2 text-[13px] leading-[19px] text-muted-foreground">
        {{ $t('sky.geo.drag') }}
      </p>
    </div>

    <div class="flex flex-col gap-7 lg:col-span-5">
      <div class="sky-reveal flex items-center gap-5">
        <MoonDisc
          :k="now.lit"
          :tilt="now.tilt"
          :north="north"
          class="size-20 flex-none md:size-24"
        />
        <div class="min-w-0">
          <p class="text-sm leading-5 text-muted-foreground">{{ $t('sky.geo.seen') }}</p>
          <p
            class="text-[clamp(1.375rem,1.1rem+1.2vw,2rem)] font-semibold leading-[1.2] tracking-[-0.01em]"
          >
            {{ phaseName }}
          </p>
        </div>
      </div>
      <dl class="sky-reveal grid grid-cols-3 gap-4 border-y py-5">
        <div v-for="tile in tiles" :key="tile.key" data-tile class="min-w-0">
          <dt class="text-sm leading-5 text-muted-foreground">{{ tile.label }}</dt>
          <dd class="mt-0.5 whitespace-nowrap text-xl font-medium leading-7 tabular-nums">
            {{ tile.value }}
          </dd>
        </div>
      </dl>
      <p
        data-explain
        class="sky-reveal max-w-[58ch] text-base leading-[1.6] tabular-nums [text-wrap:pretty]"
      >
        {{ explain }}
      </p>
      <NuxtLink
        :to="tideLink"
        data-tide-link
        class="sky-reveal -my-2 inline-flex min-h-11 items-center gap-0.5 self-start rounded text-[15px] font-semibold text-primary outline-ring focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <span>{{
          $t('sky.geo.tideLink', {
            date: skyDate(t, tz, { weekday: 'short', month: 'short', day: 'numeric' })
          })
        }}</span>
        <AppIcon name="chevron-right" :size="18" :stroke-width="2" />
      </NuxtLink>
    </div>
  </SkySection>
</template>

<script>
import { useId } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import skyMixin from '@/mixins/skyMixin'
import { localDate, phaseKey, shiftDays } from '@/utils/sky'
import { kmTo } from '@/utils/units'
import MoonDisc from './MoonDisc.vue'
import SkyHeading from './SkyHeading.vue'
import SkySection from './SkySection.vue'

const EX = 214
const EY = 116
const ORBIT = 80
const ARC = 30
const RAD = Math.PI / 180
const KEY_DAYS = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: 7,
  PageDown: -7
}

/** the moon on its orbit at the phase angle: 0° new (towards the sun), anticlockwise */
const onOrbit = (deg, r = ORBIT) => [EX - r * Math.cos(deg * RAD), EY + r * Math.sin(deg * RAD)]

export default {
  name: 'SunEarthMoon',
  components: { AppIcon, MoonDisc, SkyHeading, SkySection },
  mixins: [skyMixin],
  props: {
    t: { type: Number, required: true },
    tz: { type: String, required: true },
    now: { type: Object, required: true },
    /** the page's place: the tides link opens the station nearest it, not the forecast's */
    place: { type: Object, default: null },
    /** createSky(): finds the date for a place on the orbit. Without it the moon can't be dragged */
    sky: { type: Object, default: null },
    /** bearing of lunar north (sky.moonView), for the moon as seen from here */
    north: { type: Number, default: 0 }
  },
  emits: ['preview', 'commit'],
  setup() {
    // useId so SSR and hydration agree on the gradient's id
    return { glowId: `sky-glow-${useId()}` }
  },
  data() {
    return { EX, EY, ORBIT }
  },
  computed: {
    phase() {
      return this.now.phase
    },
    moon() {
      return onOrbit(this.phase).map((v) => Number(v.toFixed(1)))
    },
    arc() {
      const [ax, ay] = onOrbit(this.phase, ARC)
      return `M${EX - ARC},${EY} A${ARC},${ARC} 0 0 ${this.phase <= 180 ? 0 : 1} ${ax.toFixed(
        1
      )},${ay.toFixed(1)}`
    },
    angleAt() {
      const mid = this.phase <= 180 ? this.phase / 2 : this.phase + (360 - this.phase) / 2
      const [x, y] = onOrbit(mid, 48)
      return [x.toFixed(1), (y + 4).toFixed(1)]
    },
    // outside the orbit, where the line from Earth never crosses it
    moonLabel() {
      const [x, y] = onOrbit(this.phase, ORBIT + 18)
      return {
        x: x.toFixed(1),
        y: (y + 4).toFixed(1),
        anchor: x > EX + 24 ? 'start' : x < EX - 24 ? 'end' : 'middle'
      }
    },
    orbitMarks() {
      return [
        ['new', 0],
        ['firstQuarter', 90],
        ['full', 180],
        ['lastQuarter', 270]
      ].map(([key, a]) => {
        // the moon's own label takes the place of the one it is passing
        const near = Math.abs(((this.phase - a + 540) % 360) - 180) < 24
        const [x, y] = onOrbit(a)
        return {
          key,
          label: near ? '' : this.$t(`sky.geo.orbit.${key}`),
          x: x.toFixed(1),
          y: y.toFixed(1),
          tx: (a === 0 ? x - 7 : a === 180 ? x + 7 : x).toFixed(1),
          ty: (a === 90 ? y + 14 : y - 8).toFixed(1),
          anchor: a === 0 ? 'end' : a === 180 ? 'start' : 'middle'
        }
      })
    },
    sunDistance() {
      const km = this.now.sunKm
      const value = kmTo(km, this.units.distance) / 1e6
      return this.$t('sky.geo.million', { n: this.skyNumber(value, 1), unit: this.skyDistanceUnit })
    },
    lit() {
      return this.skyNumber(Math.round(this.now.lit * 100))
    },
    tiles() {
      return [
        {
          key: 'angle',
          label: this.$t('sky.geo.angle'),
          value: this.skyDegrees(this.now.elongation, 1)
        },
        { key: 'lit', label: this.$t('sky.geo.lit'), value: `${this.lit}%` },
        {
          key: 'phase',
          label: this.$t('sky.geo.phase'),
          value: this.$t(this.now.waxing ? 'sky.geo.waxing' : 'sky.geo.waning')
        }
      ]
    },
    phaseName() {
      return this.$t(`sky.phases.${phaseKey(this.phase)}`)
    },
    valueText() {
      return this.$t('sky.hero.moonValue', {
        date: this.skyDate(this.t, this.tz, { weekday: 'long', month: 'long', day: 'numeric' }),
        phase: this.phaseName,
        lit: this.$t('sky.moon.lit', { n: this.lit })
      })
    },
    explain() {
      const e = this.now.elongation
      const tide = e < 25 || e > 155 ? 'spring' : e > 65 && e < 115 ? 'neap' : 'between'
      return [
        this.$t('sky.geo.explain', { angle: this.skyNumber(Math.round(e)), lit: this.lit }),
        this.$t(this.now.waxing ? 'sky.geo.growing' : 'sky.geo.shrinking'),
        this.$t(`sky.geo.tides.${tide}`)
      ].join(' ')
    },
    aria() {
      return this.$t('sky.geo.aria', {
        angle: this.skyNumber(Math.round(this.now.elongation)),
        phase: this.phaseName
      })
    },
    date() {
      return localDate(this.t, this.tz)
    },
    tideLink() {
      const query = { date: this.date }
      if (this.place) {
        query.lat = String(Math.round(this.place.lat * 1e4) / 1e4)
        query.lon = String(Math.round(this.place.lon * 1e4) / 1e4)
        if (this.place.name) query.name = this.place.name
      }
      return { path: '/tides', query }
    }
  },
  methods: {
    down(event) {
      if (event.button !== undefined && event.button !== 0) return
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // a synthetic event has no pointer to capture
      }
      this.dragT = this.t
    },
    // the pointer's bearing from Earth is a phase angle; Astronomy Engine says when the moon is
    // there. Nearest to the last answer, so going round past new moon runs on into the next month
    move(event) {
      if (this.dragT == null) return
      const box = this.$refs.diagram.getBoundingClientRect()
      const x = ((event.clientX - box.left) / box.width) * 360
      const y = ((event.clientY - box.top) / box.height) * 232
      const phase = (Math.atan2(y - EY, EX - x) / RAD + 360) % 360
      const t = this.sky.phaseTime(this.dragT, phase)
      if (t == null) return
      this.dragT = t
      this.moved = true
      this.$emit('preview', t)
    },
    up() {
      if (this.moved) this.$emit('commit', this.dragT)
      this.dragT = null
      this.moved = false
    },
    cancel() {
      if (this.moved) this.$emit('preview', null)
      this.dragT = null
      this.moved = false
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
