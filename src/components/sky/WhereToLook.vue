<template>
  <!-- Which way to face, and how far up: the words first, then the sky as a dome seen from below.
       North up, the rim is the horizon, the middle is overhead; a body below the horizon sits
       just outside the rim. The dome is sky, so it is dark in both themes. -->
  <SkySection
    :title="$t('sky.look.title')"
    inner-class="grid items-center gap-x-6 gap-y-10 lg:grid-cols-12"
  >
    <template #heading="{ titleId }">
      <div class="flex min-w-0 flex-col gap-8 lg:col-span-5 lg:gap-12">
        <SkyHeading :id="titleId" :title="$t('sky.look.title')" class="sky-reveal" />
        <div class="flex flex-col gap-6">
          <div v-for="r in looks" :key="r.key" data-look class="sky-reveal flex flex-col gap-1">
            <span class="flex items-center gap-2 text-sm leading-5 text-muted-foreground"
              ><span aria-hidden="true" class="size-2.5 flex-none rounded-full" :class="r.dot" />{{
                r.label
              }}</span
            >
            <span
              class="tabular-nums [text-wrap:balance]"
              :class="
                r.key === 'moon'
                  ? 'text-[clamp(1.375rem,1.1rem+1.2vw,2rem)] font-medium leading-[1.25] tracking-[-0.01em]'
                  : 'text-[17px] leading-6'
              "
              >{{ r.text }}</span
            >
          </div>
        </div>
        <p
          class="sky-reveal max-w-[46ch] text-[13px] leading-[19px] text-muted-foreground [text-wrap:pretty]"
        >
          {{ $t('sky.look.note') }}
        </p>
      </div>
    </template>

    <div class="sky-reveal w-full lg:col-span-7">
      <svg
        viewBox="-4 -4 248 248"
        role="img"
        :aria-label="aria"
        class="mx-auto block w-full max-w-[36rem] lg:mr-0"
      >
        <defs>
          <radialGradient :id="domeId">
            <stop offset="0" stop-color="hsl(var(--night-lift))" />
            <stop offset="1" stop-color="hsl(var(--night))" />
          </radialGradient>
        </defs>
        <!-- one tick every 10°, longer at the points between -->
        <line
          v-for="tick in ticks"
          :key="tick.a"
          x1="120"
          :y1="120 - R - 3.5"
          x2="120"
          :y2="120 - R - (tick.long ? 7.5 : 5.5)"
          :transform="`rotate(${tick.a} 120 120)`"
          class="stroke-horizon"
          :stroke-width="tick.long ? 0.9 : 0.5"
        />
        <text
          v-for="p in points"
          :key="p.key"
          :x="p.x"
          :y="p.y"
          text-anchor="middle"
          class="text-[10px]"
          :class="p.key === 'n' ? 'fill-foreground font-semibold' : 'fill-muted-foreground'"
        >
          {{ $t(`sky.look.${p.key}`) }}
        </text>
        <g class="dark">
          <circle cx="120" cy="120" :r="R" :fill="`url(#${domeId})`" />
          <circle
            v-for="r in [61.3, 30.7]"
            :key="r"
            cx="120"
            cy="120"
            :r="r"
            fill="none"
            class="stroke-foreground/15"
            stroke-width="0.5"
          />
          <text x="122" y="87" class="fill-muted-foreground text-[8px]">{{ skyDegrees(60) }}</text>
          <text x="122" y="57" class="fill-muted-foreground text-[8px]">{{ skyDegrees(30) }}</text>
          <circle cx="120" cy="120" r="1" class="fill-foreground/50" />
          <path
            :d="track(0, 1)"
            fill="none"
            class="stroke-sun-arc-ahead"
            stroke-width="1"
            stroke-dasharray="0.1 2.6"
            stroke-linecap="round"
          />
          <path
            :d="track(2, 3)"
            fill="none"
            class="stroke-moon-arc-ahead"
            stroke-width="1.1"
            stroke-dasharray="0.1 2.6"
            stroke-linecap="round"
          />
          <!-- the way to face for the moon -->
          <line
            data-bearing
            x1="120"
            y1="120"
            :x2="rim[0].toFixed(1)"
            :y2="rim[1].toFixed(1)"
            class="stroke-primary"
            stroke-width="0.9"
            :stroke-dasharray="moonUp ? undefined : '1.6 2.2'"
          />
        </g>
        <circle
          data-sun
          :cx="sunAt[0].toFixed(1)"
          :cy="sunAt[1].toFixed(1)"
          r="5"
          :class="sunUp ? 'fill-sun' : 'fill-background stroke-sun-arc'"
          :stroke-width="sunUp ? 0 : 1"
          :stroke-dasharray="sunUp ? undefined : '2 1.4'"
        />
        <g
          data-moon
          :transform="`translate(${moonAt[0].toFixed(1)},${moonAt[1].toFixed(1)})`"
          :opacity="moonUp ? 1 : 0.7"
        >
          <circle r="7.6" class="fill-background" :opacity="moonUp ? 0 : 1" />
          <MoonDisc
            x="-7"
            y="-7"
            width="14"
            height="14"
            :k="now.lit"
            :tilt="now.tilt"
            :north="north"
          />
        </g>
      </svg>
    </div>
  </SkySection>
</template>

<script>
import { useId } from 'vue'
import skyMixin from '@/mixins/skyMixin'
import { compassPoint } from '@/utils/hourly'
import { COMPASS_R as R, compassXY, nextEvent } from '@/utils/sky'
import MoonDisc from './MoonDisc.vue'
import SkyHeading from './SkyHeading.vue'
import SkySection from './SkySection.vue'

const TICKS = Array.from({ length: 36 }, (_, i) => ({ a: i * 10, long: i % 9 === 0 }))
const POINTS = [
  { key: 'n', x: 120, y: 6 },
  { key: 'e', x: 236, y: 123.5 },
  { key: 's', x: 120, y: 241 },
  { key: 'w', x: 4, y: 123.5 }
]

export default {
  name: 'WhereToLook',
  components: { MoonDisc, SkyHeading, SkySection },
  mixins: [skyMixin],
  props: {
    t: { type: Number, required: true },
    tz: { type: String, required: true },
    day: { type: Object, required: true },
    nextDay: { type: Object, required: true },
    now: { type: Object, required: true },
    /** bearing of lunar north (sky.moonView), for the moon's marker */
    north: { type: Number, default: 0 }
  },
  setup() {
    return { domeId: `dome-${useId()}` }
  },
  data() {
    return { R, ticks: TICKS, points: POINTS }
  },
  computed: {
    sunUp() {
      return this.now.sun.alt > -0.833
    },
    moonUp() {
      return this.now.moon.alt > 0
    },
    sunAt() {
      return compassXY(this.now.sun.alt, this.now.sun.az)
    },
    moonAt() {
      return compassXY(this.now.moon.alt, this.now.moon.az)
    },
    /** the horizon under the moon */
    rim() {
      return compassXY(0, this.now.moon.az)
    },
    looks() {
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
      return [
        {
          key: 'moon',
          dot: 'bg-moon-lit shadow-[inset_0_0_0_1px_hsl(var(--moon-arc))]',
          label: this.$t('sky.moon.title'),
          text: this.lookText(this.now.moon, this.moonUp, moonNext)
        },
        {
          key: 'sun',
          dot: 'bg-sun',
          label: this.$t('sky.sun.title'),
          text: this.lookText(this.now.sun, this.sunUp, sunNext)
        }
      ]
    },
    aria() {
      return this.$t('sky.look.aria', { sun: this.looks[1].text, moon: this.looks[0].text })
    }
  },
  methods: {
    lookText(o, up, next) {
      const point = this.skyPoint(compassPoint(o.az))
      if (up)
        return this.$t('sky.look.up', {
          n: this.skyNumber(Math.round(o.alt)),
          point,
          az: this.skyDegrees(Math.round(o.az))
        })
      if (!next) return this.$t('sky.look.down', { point })
      return this.$t(next[0] === 'rise' ? 'sky.look.downRises' : 'sky.look.downSets', {
        point,
        time: this.skyClock(next[1], this.tz)
      })
    },
    // the day's path above the horizon, dotted
    track(ia, iz) {
      let d = ''
      let pen = false
      for (const q of this.day.pts) {
        if (q[ia] > 0) {
          const [x, y] = compassXY(q[ia], q[iz])
          d += `${pen ? ' L' : ' M'}${x.toFixed(1)},${y.toFixed(1)}`
          pen = true
        } else pen = false
      }
      return d.trim() || 'M0,0'
    }
  }
}
</script>
