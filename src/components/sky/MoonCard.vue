<template>
  <!-- The hero shows the moon now; this shows the month around it. Every day of the lunation as a
       small real moon, then the day's times and how near the moon is. -->
  <SkySection data-moon-section :title="$t('sky.moon.title')" :line="$t('sky.moon.line')">
    <div
      ref="strip"
      role="group"
      :aria-label="$t('sky.moon.cycle')"
      class="sky-reveal page-bleed relative mt-8 overflow-x-auto scrollbar-hide md:mt-12 lg:mx-0 lg:overflow-visible lg:px-0"
    >
      <div class="flex w-max pb-1 lg:w-full">
        <button
          v-for="d in days"
          :key="d.ds"
          type="button"
          data-lunation-day
          :aria-label="d.aria"
          :aria-pressed="String(d.selected)"
          :aria-current="d.selected ? 'date' : undefined"
          class="group flex w-[calc(var(--disc)+1.125rem)] flex-none flex-col items-center rounded-lg pb-2 pt-1 outline-ring transition-[width,flex-grow] duration-300 ease-tidy focus-visible:outline focus-visible:outline-2 motion-reduce:transition-none lg:w-0 lg:min-w-0 lg:shrink lg:grow-[var(--room)] lg:basis-0"
          :style="{ '--disc': `${d.size}px`, '--room': d.size }"
          @click="$emit('commit', d.t)"
        >
          <span class="flex h-24 items-center justify-center">
            <MoonDisc
              :k="d.k"
              :tilt="d.wax ? 90 : 270"
              class="size-[var(--disc)] flex-none transition-[width,height,opacity] duration-300 ease-tidy group-hover:opacity-100 motion-reduce:transition-none"
              :class="d.selected ? '' : 'opacity-80'"
            />
          </span>
          <span
            class="mt-1 text-[13px] leading-5 tabular-nums"
            :class="d.selected ? 'font-semibold text-foreground' : 'text-muted-foreground'"
            >{{ d.date }}</span
          >
          <span
            class="h-1.5 w-1.5 rounded-full"
            :class="d.quarter != null ? 'bg-primary' : 'bg-transparent'"
          />
        </button>
      </div>
    </div>

    <div class="sky-reveal mt-6 flex flex-wrap items-baseline gap-x-6 gap-y-1">
      <p
        data-phase
        class="text-[clamp(1.375rem,1.1rem+1.2vw,2rem)] font-semibold leading-[1.2] tracking-[-0.01em]"
      >
        {{ phaseName }}
      </p>
      <p data-phase-line class="text-[15px] leading-6 tabular-nums text-muted-foreground">
        {{ phaseLine }}
      </p>
    </div>

    <dl class="mt-10 grid grid-cols-2 gap-x-6 gap-y-9 md:mt-14 lg:grid-cols-4">
      <div
        v-for="tile in tiles"
        :key="tile.key"
        data-tile
        class="sky-reveal flex min-w-0 flex-col border-t pt-4"
      >
        <dt class="text-sm leading-5 text-muted-foreground">{{ tile.label }}</dt>
        <dd class="mt-1">
          <span
            class="block whitespace-nowrap text-[clamp(1.25rem,1.05rem+0.9vw,1.75rem)] font-medium leading-[1.25] tracking-[-0.01em] tabular-nums"
            >{{ tile.value }}</span
          >
          <span
            class="mt-1 block text-[15px] leading-[22px] tabular-nums text-muted-foreground [text-wrap:pretty]"
            >{{ tile.sub }}</span
          >
        </dd>
      </div>
    </dl>

    <div class="sky-reveal mt-12 flex flex-col gap-2 md:mt-14 lg:flex-row lg:items-center lg:gap-8">
      <h3 class="flex-none text-sm font-normal leading-5 text-muted-foreground">
        {{ $t('sky.moon.next') }}
      </h3>
      <div class="-mx-3 grid grid-cols-2 sm:flex sm:flex-wrap sm:gap-x-2">
        <button
          v-for="q in quarters"
          :key="q.t"
          type="button"
          data-quarter
          :aria-label="q.aria"
          class="flex min-h-12 items-center gap-3 rounded-full px-3 text-left text-[15px] leading-5 outline-ring hover:bg-foreground/5 focus-visible:outline focus-visible:outline-2"
          @click="$emit('commit', q.t)"
        >
          <MoonDisc :k="q.k" :tilt="q.tilt" class="size-6 flex-none" />
          <span class="flex flex-col sm:flex-row sm:gap-2">
            <span class="font-medium">{{ q.name }}</span>
            <span class="tabular-nums text-muted-foreground">{{ q.date }}</span>
          </span>
        </button>
      </div>
    </div>
  </SkySection>
</template>

<script>
import skyMixin from '@/mixins/skyMixin'
import { compassPoint } from '@/utils/hourly'
import { atMinute, minuteOfDay, phaseKey } from '@/utils/sky'
import MoonDisc from './MoonDisc.vue'
import SkySection from './SkySection.vue'

const SYNODIC_DAYS = 29.53
const MEAN_KM = 384400
// a day's disc by its distance from the chosen day
const SIZES = [88, 42, 36, 32, 30]
const QUARTERS = ['newMoon', 'firstQuarter', 'fullMoon', 'lastQuarter']

export default {
  name: 'MoonCard',
  components: { MoonDisc, SkySection },
  mixins: [skyMixin],
  props: {
    t: { type: Number, required: true },
    tz: { type: String, required: true },
    /** createSky(), for the lunation and the moon's direction at rise and set */
    sky: { type: Object, required: true },
    day: { type: Object, required: true },
    ahead: { type: Object, required: true },
    now: { type: Object, required: true }
  },
  emits: ['commit'],
  computed: {
    phaseName() {
      return this.$t(`sky.phases.${phaseKey(this.now.phase)}`)
    },
    litText() {
      return this.$t('sky.moon.lit', { n: this.skyNumber(Math.round(this.now.lit * 100)) })
    },
    phaseLine() {
      return this.$t('sky.moon.phaseLine', {
        lit: this.litText,
        age: this.skyNumber((this.now.phase / 360) * SYNODIC_DAYS, 1)
      })
    },
    lunation() {
      return this.sky.lunation(this.day.ds)
    },
    days() {
      const minute = minuteOfDay(this.t, this.tz)
      const chosen = this.lunation.findIndex((d) => d.ds === this.day.ds)
      return this.lunation.map((d, i) => ({
        ...d,
        size: SIZES[Math.min(Math.abs(i - chosen), SIZES.length - 1)],
        // picking a day keeps the time of day
        t: atMinute(d.ds, this.tz, minute),
        selected: d.ds === this.day.ds,
        date: this.skyDate(d.ds, this.tz, { day: 'numeric' }),
        aria: this.$t('sky.moon.dayAria', {
          date: this.skyDate(d.ds, this.tz, { weekday: 'long', month: 'long', day: 'numeric' }),
          lit: this.$t('sky.moon.lit', { n: this.skyNumber(Math.round(d.k * 100)) })
        })
      }))
    },
    tiles() {
      const { rise, set, high } = this.day.moon
      const dir = (t) =>
        this.$t('sky.moon.inThe', {
          point: this.skyPoint(compassPoint(this.sky.hor('Moon', t).az))
        })
      const size = Math.round((MEAN_KM / this.now.moonKm - 1) * 100)
      return [
        {
          key: 'rise',
          label: this.$t('sky.moon.rise'),
          value: this.skyClock(rise, this.tz),
          sub: rise == null ? this.$t('sky.moon.noRise') : dir(rise)
        },
        {
          key: 'high',
          label: this.$t('sky.moon.highest'),
          value: high ? this.skyClock(high.t, this.tz) : '—',
          sub: high
            ? this.$t('sky.chart.above', { n: this.skyNumber(Math.round(high.alt)) })
            : this.$t('sky.moon.notThisDay')
        },
        {
          key: 'set',
          label: this.$t('sky.moon.set'),
          value: this.skyClock(set, this.tz),
          sub: set == null ? this.$t('sky.moon.noSet') : dir(set)
        },
        {
          key: 'distance',
          label: this.$t('sky.moon.distance'),
          value: this.skyDistance(this.now.moonKm),
          sub:
            size === 0
              ? this.$t('sky.moon.average')
              : this.$t(size > 0 ? 'sky.moon.bigger' : 'sky.moon.smaller', {
                  n: this.skyNumber(Math.abs(size))
                })
        }
      ]
    },
    quarters() {
      const k = [0, 0.5, 1, 0.5]
      return this.ahead.quarters.map((q) => {
        const name = this.$t(`sky.phases.${QUARTERS[q.quarter]}`)
        return {
          t: q.t,
          name,
          k: k[q.quarter],
          tilt: q.quarter === 3 ? 270 : 90,
          date: this.skyDate(q.t, this.tz, { month: 'short', day: 'numeric' }),
          aria: this.$t('sky.moon.quarterAria', {
            name,
            date: this.skyDate(q.t, this.tz, { weekday: 'long', month: 'long', day: 'numeric' })
          })
        }
      })
    }
  },
  watch: {
    'day.ds'() {
      this.$nextTick(this.centre)
    }
  },
  mounted() {
    this.centre()
  },
  methods: {
    // on small screens the strip scrolls sideways: keep the chosen day in the middle of it.
    // scrollLeft, not scrollIntoView, which would move the page too
    centre() {
      const strip = this.$refs.strip
      const day = strip?.querySelector('[aria-current]')
      if (!day) return
      strip.scrollLeft = day.offsetLeft - (strip.clientWidth - day.offsetWidth) / 2
    }
  }
}
</script>
