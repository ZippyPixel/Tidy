<template>
  <!-- One line per planet: how bright it is, where it is now, and the hours it spends above the
       horizon on one shared day, with the night shaded and the chosen moment across all of them -->
  <SkySection data-planets-section :title="$t('sky.planets.title')" :line="$t('sky.planets.line')">
    <div class="mt-8 md:mt-12">
      <div
        v-for="p in rows"
        :key="p.b"
        data-planet
        class="sky-reveal grid items-center gap-x-8 gap-y-3 border-t py-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"
      >
        <span class="flex min-w-0 items-center gap-4">
          <span aria-hidden="true" class="flex size-6 flex-none items-center justify-center">
            <span
              class="rounded-full"
              :class="p.visible ? 'bg-sun' : 'bg-moon-arc-ahead'"
              :style="{ width: `${p.size}px`, height: `${p.size}px` }"
            />
          </span>
          <span class="flex min-w-0 flex-col">
            <span class="flex flex-wrap items-baseline gap-x-3">
              <span
                class="text-[clamp(1.25rem,1.1rem+0.7vw,1.625rem)] font-medium leading-8 tracking-[-0.01em]"
                >{{ $t(`sky.planets.names.${p.b}`) }}</span
              >
              <span
                v-if="p.visible"
                data-visible
                class="whitespace-nowrap text-sm font-semibold leading-5 text-primary"
                >{{ $t('sky.planets.visible') }}</span
              >
              <span class="text-sm leading-5 text-muted-foreground">{{
                $t(`sky.planets.brightness.${p.bright}`)
              }}</span>
            </span>
            <span
              class="text-[15px] leading-[22px] tabular-nums text-muted-foreground [text-wrap:pretty]"
              >{{ p.sub }}</span
            >
          </span>
        </span>
        <span class="flex min-w-0 flex-col gap-2">
          <span role="img" :aria-label="p.aria" class="relative block h-3">
            <span class="absolute inset-0 overflow-hidden rounded-full bg-foreground/[0.06]">
              <span
                v-for="(n, i) in nights"
                :key="`n${i}`"
                class="absolute inset-y-0 bg-foreground/[0.1]"
                :style="{ left: `${n.from}%`, width: `${n.width}%` }"
              />
              <span
                v-for="(u, i) in p.spans"
                :key="i"
                class="absolute inset-y-0 rounded-full"
                :class="p.visible ? 'bg-sun' : 'bg-moon-arc'"
                :style="{ left: `${u.from}%`, width: `${u.width}%` }"
              />
            </span>
            <span
              class="absolute -inset-y-1.5 border-l-2 border-primary"
              :style="{ left: `calc(${at}% - 1px)` }"
            />
          </span>
          <span class="text-[13px] leading-[18px] tabular-nums text-muted-foreground"
            >↑ {{ skyClock(p.rise, tz) }}&nbsp;&nbsp;↓ {{ skyClock(p.set, tz) }}</span
          >
        </span>
      </div>
    </div>
  </SkySection>
</template>

<script>
import skyMixin from '@/mixins/skyMixin'
import { compassPoint } from '@/utils/hourly'
import { brightnessKey, minuteOfDay, nextEvent } from '@/utils/sky'
import SkySection from './SkySection.vue'

export default {
  name: 'PlanetsCard',
  components: { SkySection },
  mixins: [skyMixin],
  props: {
    t: { type: Number, required: true },
    tz: { type: String, required: true },
    day: { type: Object, required: true },
    now: { type: Object, required: true }
  },
  computed: {
    at() {
      return this.pct(this.t)
    },
    /** civil night either side of the day, or all of it in the polar night */
    nights() {
      const { rise, set, civilDawn, civilDusk } = this.day.sun
      if (rise != null && set != null)
        return [
          this.span(0, this.pct(civilDawn ?? rise)),
          this.span(this.pct(civilDusk ?? set), 100)
        ].filter(Boolean)
      return this.day.pts[72][0] < -0.833 ? [this.span(0, 100)] : []
    },
    rows() {
      const sunAlt = this.now.sun.alt
      return this.now.planets.map((p) => {
        const { rise, set } = this.day.planets.find((d) => d.b === p.b)
        const up = p.alt > 0
        // visible: at least 5° up with the sun at least 6° down
        const visible = p.alt > 5 && sunAlt < -6
        let sub
        if (up) {
          const where = this.$t('sky.planets.high', {
            n: this.skyNumber(Math.round(p.alt)),
            point: this.skyPoint(compassPoint(p.az))
          })
          sub = visible
            ? where
            : `${where}${this.$t(sunAlt >= -6 ? 'sky.planets.daylight' : 'sky.planets.low')}`
        } else {
          const next = nextEvent(
            [
              ['rise', rise],
              ['set', set]
            ],
            this.t
          )
          sub =
            next && next[0] === 'rise'
              ? this.$t('sky.planets.belowRises', { time: this.skyClock(next[1], this.tz) })
              : this.$t('sky.planets.below')
        }
        const spans = this.upSpans(rise, set, up)
        return {
          b: p.b,
          rise,
          set,
          visible,
          sub,
          spans,
          bright: brightnessKey(p.mag),
          // brighter is a smaller magnitude: Venus fills the slot, a faint Mercury is a speck
          size: Math.round(Math.max(5, Math.min(18, 11 - 2 * p.mag))),
          aria: this.$t('sky.planets.upAria', {
            name: this.$t(`sky.planets.names.${p.b}`),
            spans: this.spansText(rise, set, spans)
          })
        }
      })
    }
  },
  methods: {
    pct(t) {
      return (minuteOfDay(t, this.tz) / 1440) * 100
    },
    span(from, to) {
      return to > from ? { from, width: to - from } : null
    },
    /** the parts of the day above the horizon; with neither a rise nor a set it is all or nothing */
    upSpans(rise, set, up) {
      if (rise == null && set == null) return up ? [this.span(0, 100)] : []
      const from = rise == null ? 0 : this.pct(rise)
      const to = set == null ? 100 : this.pct(set)
      if (from < to) return [this.span(from, to)]
      return [this.span(0, to), this.span(from, 100)].filter(Boolean)
    },
    spansText(rise, set, spans) {
      if (rise == null && set == null)
        return this.$t(spans.length ? 'sky.planets.upAllDay' : 'sky.planets.upNever')
      const text = (a, b) =>
        this.$t('sky.planets.span', {
          from: this.skyClock(a ?? this.day.ds, this.tz),
          to: this.skyClock(b ?? this.day.end, this.tz)
        })
      if (spans.length < 2) return text(rise, set)
      return `${text(null, set)}, ${text(rise, null)}`
    }
  }
}
</script>
