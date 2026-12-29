<template>
  <!-- The hero's sky comes down to a horizon here: the whole day from edge to edge, the moon and
       the sun at their true heights, the light at the horizon as it is at each hour. Above the
       horizon it is always night-dark; below it is the ground, in the theme's own surfaces.
       Height runs from 90° to −45°, so the horizon sits two thirds down. -->
  <section
    ref="root"
    data-sky-path
    :aria-labelledby="titleId"
    :data-seen="seen ? '' : undefined"
    class="relative"
  >
    <div class="dark bg-night text-foreground">
      <div class="page-gutter mx-auto w-full max-w-7xl pb-6 pt-[clamp(3rem,7vw,6rem)]">
        <SkyHeading
          :id="titleId"
          :title="$t('sky.chart.title')"
          :line="$t('sky.chart.line')"
          class="sky-reveal"
        />
      </div>
    </div>

    <div data-plot class="relative h-[clamp(21rem,62vh,38rem)] overflow-x-clip">
      <!-- the sky -->
      <div class="dark absolute inset-x-0 top-0 h-[66.667%] bg-night text-foreground">
        <div
          aria-hidden="true"
          class="absolute inset-0 [mask-image:linear-gradient(to_top,#000_0%,rgb(0_0_0/0.55)_22%,rgb(0_0_0/0.16)_58%,transparent_92%)]"
          :style="{ background: light }"
        />
        <!-- the warm light low on the horizon where the sun comes up and goes down -->
        <div
          v-for="m in sunMarks"
          :key="`glow-${m.key}`"
          aria-hidden="true"
          data-glow
          class="absolute bottom-0 h-[62%] w-[max(22%,11rem)] -translate-x-1/2 bg-[radial-gradient(50%_100%_at_50%_100%,rgb(232_142_84/0.82)_0%,rgb(206_108_92/0.42)_34%,rgb(122_78_128/0.18)_64%,transparent_100%)]"
          :style="{ left: `${m.at}%` }"
        />
        <span
          v-for="a in [60, 30]"
          :key="a"
          aria-hidden="true"
          class="absolute inset-x-0 border-t border-foreground/[0.07]"
          :style="{ top: `${((TOP - a) / TOP) * 100}%` }"
        >
          <span
            class="absolute left-[max(var(--gutter),env(safe-area-inset-left))] top-1 text-xs leading-4 tabular-nums text-foreground/50"
            >{{ skyDegrees(a) }}</span
          >
        </span>
        <svg
          :viewBox="`0 0 1000 ${TOP}`"
          preserveAspectRatio="none"
          role="img"
          :aria-label="aria"
          class="sky-unroll absolute inset-0 block size-full"
        >
          <defs>
            <linearGradient :id="fillId" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="hsl(var(--moon-lit))" stop-opacity="0.2" />
              <stop offset="1" stop-color="hsl(var(--moon-lit))" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path :d="`${path(2)} L1000,${SPAN} L0,${SPAN} Z`" :fill="`url(#${fillId})`" />
          <path
            :d="path(0)"
            fill="none"
            class="stroke-sun-arc"
            stroke-width="1.75"
            stroke-linejoin="round"
            vector-effect="non-scaling-stroke"
          />
          <path
            :d="path(2)"
            fill="none"
            class="stroke-moon-lit"
            stroke-width="2.75"
            stroke-linejoin="round"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <!-- where the moon comes up and goes down -->
        <div
          v-for="m in moonMarks"
          :key="m.key"
          aria-hidden="true"
          :data-moon-mark="m.key"
          class="sky-reveal pointer-events-none absolute flex whitespace-nowrap delay-500"
          :class="m.end ? 'flex-row-reverse text-right' : ''"
          :style="{
            [m.end ? 'right' : 'left']: `${m.end ? 100 - m.at : m.at}%`,
            bottom: m.raised ? '46px' : '10px'
          }"
        >
          <span class="px-3 text-[13px] leading-[18px]">
            <span class="block text-foreground/70">{{ m.label }}</span>
            <span class="block font-semibold tabular-nums">{{ m.time }}</span>
          </span>
        </div>
      </div>

      <!-- the ground -->
      <div
        data-ground
        class="absolute inset-x-0 bottom-0 h-[33.333%] overflow-hidden border-t border-horizon bg-background"
      >
        <svg
          aria-hidden="true"
          :viewBox="`0 ${TOP} 1000 ${SPAN - TOP}`"
          preserveAspectRatio="none"
          class="sky-unroll absolute inset-0 block size-full [mask-image:linear-gradient(#000,transparent_82%)]"
        >
          <path
            :d="path(0)"
            fill="none"
            class="stroke-sun-arc-ahead"
            stroke-width="1.5"
            stroke-dasharray="2 5"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
          />
          <path
            :d="path(2)"
            fill="none"
            class="stroke-moon-arc-ahead"
            stroke-width="1.75"
            stroke-dasharray="2 5"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <div
          v-for="m in sunMarks"
          :key="m.key"
          aria-hidden="true"
          class="pointer-events-none absolute top-0 whitespace-nowrap text-[13px] leading-[18px]"
          :class="m.end ? '-translate-x-full text-right' : ''"
          :style="{ left: `${m.at}%` }"
        >
          <span
            class="absolute top-0 h-2.5 border-l-[1.5px] border-sun-arc"
            :class="m.end ? 'right-0' : 'left-0'"
          />
          <span class="block px-2.5 pt-2.5">
            <span class="block text-muted-foreground">{{ m.label }}</span>
            <span class="block font-semibold tabular-nums">{{ m.time }}</span>
          </span>
        </div>
      </div>

      <!-- the chosen moment -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-y-0 w-px bg-[linear-gradient(transparent,hsl(var(--horizon)/0.85)_16%,hsl(var(--horizon)/0.85)_84%,transparent)]"
        :style="{ left: `${at}%` }"
      />
      <div
        aria-hidden="true"
        data-now-chip
        class="dark pointer-events-none absolute top-0 whitespace-nowrap rounded-full bg-foreground px-2.5 py-1 text-[13px] font-semibold leading-[18px] tabular-nums text-background"
        :style="{ left: `${at}%`, transform: `translateX(${chipShift}%)` }"
      >
        {{ skyClock(shownT, tz) }}
      </div>
      <div
        aria-hidden="true"
        data-sun-marker
        class="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sun shadow-[0_0_0_5px_hsl(var(--sun)/0.22),0_0_26px_4px_hsl(var(--sun)/0.35)]"
        :class="{
          'opacity-0': now.sun.alt < BOTTOM,
          'opacity-50': !sunUp && now.sun.alt >= BOTTOM
        }"
        :style="mark(now.sun.alt)"
      />
      <MoonDisc
        data-moon-marker
        class="pointer-events-none absolute size-9 -translate-x-1/2 -translate-y-1/2 md:size-11"
        :class="{
          'opacity-0': now.moon.alt < BOTTOM,
          'opacity-55': !moonUp && now.moon.alt >= BOTTOM
        }"
        :style="mark(now.moon.alt)"
        :k="now.lit"
        :tilt="now.tilt"
        :north="north"
      />

      <!-- dragging across the sky sets the time like the slider; pan-y keeps the page scrolling -->
      <div
        aria-hidden="true"
        data-scrub
        class="absolute inset-0 cursor-ew-resize touch-pan-y"
        @pointerdown="scrubDown"
        @pointermove="scrubMove"
        @pointerup="scrubUp"
        @pointercancel="scrubCancel"
      />
    </div>

    <div
      aria-hidden="true"
      class="relative h-4 overflow-x-clip text-xs leading-4 tabular-nums text-muted-foreground"
    >
      <span
        v-for="h in [0, 3, 6, 9, 12, 15, 18, 21, 24]"
        :key="h"
        class="absolute whitespace-nowrap"
        :class="{ 'max-md:hidden': h % 6 !== 0 }"
        :style="hourStyle(h)"
        >{{ formatHour(h % 24) }}</span
      >
    </div>

    <div
      class="page-gutter mx-auto grid w-full max-w-7xl gap-x-6 gap-y-8 pt-10 sm:grid-cols-2 md:pt-14"
    >
      <div
        v-for="r in reads"
        :key="r.key"
        data-read
        class="sky-reveal flex min-w-0 flex-col gap-1.5"
      >
        <span class="flex items-center gap-2 text-sm leading-5 text-muted-foreground"
          ><span aria-hidden="true" class="size-2.5 flex-none rounded-full" :class="r.dot" />{{
            r.label
          }}</span
        >
        <span
          class="text-[clamp(1.375rem,1.1rem+1.2vw,2rem)] font-medium leading-[1.2] tracking-[-0.01em] tabular-nums [text-wrap:balance]"
          >{{ r.value }}</span
        >
        <span class="text-[15px] leading-[22px] tabular-nums text-muted-foreground">{{
          r.sub
        }}</span>
      </div>
    </div>
  </section>
</template>

<script>
import { ref, useId } from 'vue'
import { useSeen } from '@/composables/useSeen'
import skyMixin from '@/mixins/skyMixin'
import skyScrub from '@/mixins/skyScrub'
import weatherMixin from '@/mixins/weatherMixin'
import { compassPoint } from '@/utils/hourly'
import { atMinute, lightKey, minuteOfDay, nextEvent, phaseKey } from '@/utils/sky'
import { dayLight } from '@/utils/skyLight'
import MoonDisc from './MoonDisc.vue'
import SkyHeading from './SkyHeading.vue'

const TOP = 90
const BOTTOM = -45
const SPAN = TOP - BOTTOM
// rise and set closer than this (share of the day) would run into each other on a phone
const CLOSE = 36

export default {
  name: 'SkyPathChart',
  components: { MoonDisc, SkyHeading },
  mixins: [skyMixin, skyScrub, weatherMixin],
  props: {
    t: { type: Number, required: true },
    tz: { type: String, required: true },
    /** sky.day() for the chosen day and the next, sky.instant(t) */
    day: { type: Object, required: true },
    nextDay: { type: Object, required: true },
    now: { type: Object, required: true },
    /** bearing of lunar north (sky.moonView), for the moon's marker */
    north: { type: Number, default: 0 }
  },
  setup() {
    const root = ref(null)
    const id = useId()
    return { root, seen: useSeen(root), titleId: `${id}-title`, fillId: `${id}-fill` }
  },
  data() {
    return { SPAN, BOTTOM, TOP }
  },
  computed: {
    at() {
      return ((this.dragMinute ?? minuteOfDay(this.t, this.tz)) / 1440) * 100
    },
    shownT() {
      return this.dragMinute == null ? this.t : atMinute(this.t, this.tz, this.dragMinute)
    },
    chipShift() {
      return this.at < 6 ? -12 : this.at > 94 ? -88 : -50
    },
    sunUp() {
      return this.now.sun.alt > -0.833
    },
    moonUp() {
      return this.now.moon.alt > 0
    },
    light() {
      return dayLight(this.day.pts)
    },
    moonMarks() {
      const { rise, set } = this.day.moon
      const close =
        rise != null && set != null && Math.abs(this.xPct(rise) - this.xPct(set)) < CLOSE
      return [
        // the path climbs away to the right of a rise and comes down on the left of a set, so
        // the words stand on the other side unless the edge is in the way
        rise != null && {
          key: 'rise',
          at: this.xPct(rise),
          end: this.xPct(rise) > 16,
          raised: close && rise > set,
          label: this.$t('sky.moon.rise'),
          time: this.skyClock(rise, this.tz)
        },
        set != null && {
          key: 'set',
          at: this.xPct(set),
          end: this.xPct(set) > 84,
          raised: close && set > rise,
          label: this.$t('sky.moon.set'),
          time: this.skyClock(set, this.tz)
        }
      ].filter(Boolean)
    },
    sunMarks() {
      const { rise, set } = this.day.sun
      return [
        rise != null && {
          key: 'rise',
          at: this.xPct(rise),
          end: false,
          label: this.$t('sky.sun.sunrise'),
          time: this.skyClock(rise, this.tz)
        },
        set != null && {
          key: 'set',
          at: this.xPct(set),
          end: true,
          label: this.$t('sky.sun.sunset'),
          time: this.skyClock(set, this.tz)
        }
      ].filter(Boolean)
    },
    reads() {
      const n = this.now
      const { sun, moon } = this.day
      const next = this.nextDay
      const sunNext = nextEvent(
        [
          ['rise', sun.rise],
          ['set', sun.set],
          ['rise', next.sun.rise],
          ['set', next.sun.set]
        ],
        this.t
      )
      const moonNext = nextEvent(
        [
          ['rise', moon.rise],
          ['set', moon.set],
          ['rise', next.moon.rise],
          ['set', next.moon.set]
        ],
        this.t
      )
      const height = (o, up) =>
        this.$t(up ? 'sky.chart.above' : 'sky.chart.below', {
          n: this.skyNumber(Math.abs(Math.round(o.alt)))
        })
      const where = (o, e, up) =>
        `${this.skyPoint(compassPoint(o.az))} (${this.skyDegrees(
          Math.round(o.az)
        )}) · ${this.skyNextText(e, up, this.t, this.tz)}`
      return [
        {
          key: 'moon',
          dot: 'bg-moon-lit shadow-[inset_0_0_0_1px_hsl(var(--moon-arc))]',
          label: this.$t('sky.chart.moonLabel', {
            phase: this.$t(`sky.phases.${phaseKey(n.phase)}`),
            lit: this.skyNumber(Math.round(n.lit * 100))
          }),
          value: height(n.moon, this.moonUp),
          sub: where(n.moon, moonNext, this.moonUp)
        },
        {
          key: 'sun',
          dot: 'bg-sun',
          label: this.$t('sky.chart.sunLabel', {
            light: this.$t(`sky.light.${lightKey(n.sun.alt)}`)
          }),
          value: height(n.sun, this.sunUp),
          sub: where(n.sun, sunNext, this.sunUp)
        }
      ]
    },
    aria() {
      const { sun, moon } = this.day
      return this.$t('sky.chart.aria', {
        date: this.skyDate(this.t, this.tz, { weekday: 'long', month: 'long', day: 'numeric' }),
        sunrise: this.skyClock(sun.rise, this.tz),
        sunset: this.skyClock(sun.set, this.tz),
        moonrise: this.skyClock(moon.rise, this.tz),
        moonset: this.skyClock(moon.set, this.tz)
      })
    }
  },
  methods: {
    xPct(t) {
      return (minuteOfDay(t, this.tz) / 1440) * 100
    },
    path(col) {
      return this.day.pts
        .map(
          (q, i) =>
            `${i ? 'L' : 'M'}${((i / 144) * 1000).toFixed(1)},${(
              TOP - Math.max(BOTTOM - 5, q[col])
            ).toFixed(1)}`
        )
        .join(' ')
    },
    mark(alt) {
      const top = ((TOP - alt) / SPAN) * 100
      return { left: `${this.at}%`, top: `${Math.max(0, Math.min(100, top))}%` }
    },
    hourStyle(h) {
      if (h === 0) return { left: 'var(--gutter)' }
      if (h === 24) return { right: 'var(--gutter)' }
      return { left: `${(h / 24) * 100}%`, transform: 'translateX(-50%)' }
    }
  }
}
</script>
