<template>
  <!-- The sun's day as one drawing: its true height from first light to full darkness, with the
       length of the day standing under the horizon. The part already travelled is bright, as on
       the dashboard's arcs. -->
  <SkySection
    data-sun-section
    :title="$t('sky.sun.title')"
    :line="$t('sky.sun.line')"
    class="sky-sun"
  >
    <div
      data-dome
      class="relative mt-10 h-[var(--dome-h)] md:mt-4"
      :style="{ '--dome-h': DOME_H }"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        class="sky-unroll absolute inset-0 block size-full"
      >
        <defs>
          <linearGradient :id="fillId" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="hsl(var(--sun))" stop-opacity="0.3" />
            <stop offset="1" stop-color="hsl(var(--sun))" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        <path v-if="upSpan" :d="area" :fill="`url(#${fillId})`" />
        <path
          v-for="(d, i) in below"
          :key="i"
          :d="d"
          fill="none"
          class="stroke-sun-arc-ahead"
          stroke-width="1.5"
          stroke-dasharray="2 5"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
        <path
          v-if="ahead"
          :d="ahead"
          fill="none"
          class="stroke-sun-arc-ahead"
          stroke-width="2.5"
          vector-effect="non-scaling-stroke"
        />
        <path
          v-if="passed"
          :d="passed"
          fill="none"
          class="stroke-sun-arc"
          stroke-width="3.5"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      <span class="absolute inset-x-0 border-t border-horizon/60" :style="{ top: `${y(0)}%` }" />
      <span
        v-for="dot in dots"
        :key="dot.key"
        class="absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background"
        :class="dot.dot"
        :style="{ left: `${dot.x}%`, top: `${dot.y}%` }"
      />
      <span
        v-for="m in ends"
        :key="m.key"
        class="absolute whitespace-nowrap px-1 pt-2.5 text-[13px] leading-[18px]"
        :class="m.end ? '-translate-x-full text-right' : ''"
        :style="{ left: `${m.x}%`, top: `${y(0)}%` }"
      >
        <span class="block text-muted-foreground">{{ m.label }}</span>
        <span class="block font-semibold tabular-nums">{{ skyClock(m.t, tz) }}</span>
      </span>
      <span
        v-if="day.sun.noon"
        class="absolute -translate-x-1/2 -translate-y-full whitespace-nowrap pb-4 text-center text-[13px] leading-[18px]"
        :style="{ left: `${x(minute(day.sun.noon.t))}%`, top: `${y(day.sun.noon.alt)}%` }"
      >
        <span class="block text-muted-foreground">{{ $t('sky.sun.noon') }}</span>
        <span class="block font-semibold tabular-nums">{{ skyClock(day.sun.noon.t, tz) }}</span>
      </span>
      <span
        v-if="marker"
        data-dome-sun
        class="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full"
        :class="
          sunUp
            ? 'bg-sun shadow-[0_0_0_7px_hsl(var(--sun)/0.2),0_0_44px_8px_hsl(var(--sun)/0.35)]'
            : 'border-2 border-dashed border-sun-arc bg-background'
        "
        :style="{ left: `${marker.x}%`, top: `${marker.y}%` }"
      />
    </div>

    <div
      class="sky-reveal relative z-[1] mx-auto flex max-w-[34rem] flex-col items-center text-center"
      :style="{ marginTop: `calc(${((y(0) - 100) / 100).toFixed(3)} * ${DOME_H} + 1.75rem)` }"
    >
      <div data-tile class="flex flex-col items-center">
        <span class="text-sm leading-5 text-muted-foreground">{{ length.label }}</span>
        <span
          class="text-[clamp(2.75rem,1.8rem+4vw,5rem)] font-extralight leading-[1.05] tracking-[-0.035em] tabular-nums"
          >{{ length.value }}</span
        >
        <span class="mt-1 text-[15px] leading-[22px] tabular-nums text-muted-foreground">{{
          length.sub
        }}</span>
      </div>
    </div>

    <ol class="sky-reveal mt-12 grid gap-x-6 md:mt-16 md:grid-cols-2 xl:grid-cols-7 xl:gap-x-4">
      <li
        v-for="row in rows"
        :key="row.key"
        data-sun-row
        class="flex items-baseline justify-between gap-4 border-t py-3 text-[15px] leading-[22px] xl:flex-col-reverse xl:justify-end xl:gap-1 xl:py-4"
        :class="{ 'text-muted-foreground': row.past }"
      >
        <span class="flex min-w-0 items-baseline gap-2.5 xl:text-sm xl:leading-5"
          ><span
            class="size-[7px] flex-none -translate-y-px rounded-full xl:hidden"
            :class="row.dot"
          />{{ row.label }}</span
        >
        <span class="whitespace-nowrap font-semibold tabular-nums xl:text-lg">{{
          skyClock(row.t, tz)
        }}</span>
      </li>
    </ol>

    <div class="mt-12 grid gap-x-10 gap-y-10 md:mt-16 md:grid-cols-3">
      <div v-for="tile in tiles" :key="tile.key" data-tile class="sky-reveal flex min-w-0 flex-col">
        <div class="mb-4 flex h-16 items-end" aria-hidden="true">
          <!-- a pole and its shadow, to scale -->
          <svg v-if="tile.key === 'shadow'" viewBox="0 0 220 64" class="h-16 w-full max-w-[220px]">
            <line x1="0" y1="62" x2="220" y2="62" class="stroke-horizon" stroke-width="1" />
            <line
              v-if="shadow"
              x1="8"
              y1="61"
              :x2="(8 + pole * shadow).toFixed(1)"
              y2="61"
              class="stroke-foreground/45"
              stroke-width="4"
            />
            <line
              x1="8"
              y1="62"
              x2="8"
              :y2="(62 - pole).toFixed(1)"
              class="stroke-foreground"
              stroke-width="3"
              stroke-linecap="round"
            />
            <line
              v-if="shadow"
              x1="8"
              :y1="(62 - pole).toFixed(1)"
              :x2="(8 + pole * shadow).toFixed(1)"
              y2="61"
              class="stroke-sun-arc"
              stroke-width="1"
              stroke-dasharray="2 4"
            />
          </svg>
          <!-- when in the day the light comes, morning and evening -->
          <div
            v-else
            class="relative mb-0.5 h-3 w-full max-w-[320px] rounded-full bg-foreground/[0.09]"
          >
            <span
              v-for="(b, i) in tile.bands"
              :key="i"
              class="absolute inset-y-0 min-w-1.5 rounded-full"
              :class="tile.key === 'golden' ? 'bg-sun' : 'bg-primary'"
              :style="{ left: `${b.from}%`, width: `${b.width}%` }"
            />
            <span
              class="absolute -inset-y-1.5 border-l-[1.5px] border-foreground/60"
              :class="{ hidden: nowX < 0 || nowX > 100 }"
              :style="{ left: `${nowX}%` }"
            />
          </div>
        </div>
        <span class="text-sm leading-5 text-muted-foreground">{{ tile.label }}</span>
        <span
          class="mt-1 text-[clamp(1.25rem,1.05rem+0.7vw,1.625rem)] font-light leading-[1.25] tracking-[-0.01em] tabular-nums"
          >{{ tile.value }}</span
        >
        <span class="mt-1 text-[15px] leading-[22px] tabular-nums text-muted-foreground">{{
          tile.sub
        }}</span>
      </div>
    </div>
  </SkySection>
</template>

<script>
import { useId } from 'vue'
import skyMixin from '@/mixins/skyMixin'
import { minuteOfDay } from '@/utils/sky'
import { shortKey } from '@/utils/units'
import SkySection from './SkySection.vue'

const RAD = Math.PI / 180
const FLOOR = -20
const EDGE_MIN = 25
const DOME_H = 'clamp(20rem, 38vw, 30rem)'

export default {
  name: 'SunCard',
  components: { SkySection },
  mixins: [skyMixin],
  props: {
    t: { type: Number, required: true },
    tz: { type: String, required: true },
    day: { type: Object, required: true },
    prevDay: { type: Object, required: true },
    now: { type: Object, required: true }
  },
  setup() {
    return { fillId: `sun-${useId()}` }
  },
  data() {
    return { DOME_H }
  },
  computed: {
    sunUp() {
      return this.now.sun.alt > -0.833
    },
    /** the minutes drawn: first light to full darkness, or the whole day where the sun keeps no such hours */
    range() {
      const s = this.day.sun
      const from = s.astroDawn ?? s.civilDawn ?? s.rise
      const to = s.astroDusk ?? s.civilDusk ?? s.set
      if (from == null || to == null || to <= from) return [0, 1440]
      return [Math.max(0, this.minute(from) - EDGE_MIN), Math.min(1440, this.minute(to) + EDGE_MIN)]
    },
    ceiling() {
      const top = Math.max(12, ...this.day.pts.map((p) => p[0]))
      return top + (top - FLOOR) * 0.2
    },
    /** [from, to] minutes with the sun above the horizon, or null */
    upSpan() {
      const { rise, set } = this.day.sun
      if (rise != null && set != null && set > rise) return [this.minute(rise), this.minute(set)]
      if (rise == null && set == null) return this.day.pts[72][0] > 0 ? this.range : null
      return rise != null ? [this.minute(rise), this.range[1]] : [this.range[0], this.minute(set)]
    },
    area() {
      const [a, b] = this.upSpan
      const base = (this.y(0) * 10).toFixed(1)
      return `${this.curve(a, b)} L${(this.x(b) * 10).toFixed(1)},${base} L${(
        this.x(a) * 10
      ).toFixed(1)},${base} Z`
    },
    below() {
      const [from, to] = this.range
      if (!this.upSpan) return [this.curve(from, to)]
      const [a, b] = this.upSpan
      return [a > from && this.curve(from, a), b < to && this.curve(b, to)].filter(Boolean)
    },
    passed() {
      if (!this.upSpan) return null
      const [a, b] = this.upSpan
      const m = Math.min(b, this.minute(this.t))
      return m > a ? this.curve(a, m) : null
    },
    ahead() {
      if (!this.upSpan) return null
      const [a, b] = this.upSpan
      const m = Math.max(a, this.minute(this.t))
      return m < b ? this.curve(m, b) : null
    },
    marker() {
      const m = this.minute(this.t)
      const [from, to] = this.range
      if (m < from || m > to || this.now.sun.alt < FLOOR + 1) return null
      return { x: this.x(m), y: this.y(this.now.sun.alt) }
    },
    nowX() {
      return this.x(this.minute(this.t))
    },
    dots() {
      return this.rows
        .filter((r) => r.t != null)
        .map((r) => ({
          key: r.key,
          dot: r.dot,
          x: this.x(this.minute(r.t)),
          y: this.y(this.altitude(this.minute(r.t)))
        }))
        .filter((d) => d.y <= 100)
    },
    ends() {
      const { rise, set } = this.day.sun
      return [
        rise != null && {
          key: 'rise',
          t: rise,
          x: this.x(this.minute(rise)) + 1,
          label: this.$t('sky.sun.sunrise')
        },
        set != null && {
          key: 'set',
          t: set,
          x: this.x(this.minute(set)) - 1,
          end: true,
          label: this.$t('sky.sun.sunset')
        }
      ].filter(Boolean)
    },
    length() {
      const s = this.day.sun
      const p = this.prevDay.sun
      const len = s.rise != null && s.set != null ? s.set - s.rise : null
      const before = p.rise != null && p.set != null ? p.set - p.rise : null
      const diff = len != null && before != null ? Math.round((len - before) / 1000) : null
      let sub = len == null ? this.$t(this.sunUp ? 'sky.upAllDay' : 'sky.downAllDay') : ''
      if (diff != null) {
        const abs = Math.abs(diff)
        sub =
          abs < 1
            ? this.$t('sky.sun.sameLength')
            : this.$t(diff > 0 ? 'sky.sun.longer' : 'sky.sun.shorter', {
                m: this.skyNumber(Math.floor(abs / 60)),
                s: this.skyNumber(abs % 60).padStart(2, this.skyNumber(0))
              })
      }
      return {
        label: this.$t('sky.sun.dayLength'),
        value: len != null ? this.skyDuration(len) : '—',
        sub
      }
    },
    /** the shadow's length in heights of the thing casting it, or null when the sun is too low */
    shadow() {
      const alt = this.now.sun.alt
      return alt > 0.5 ? Math.min(20, 1 / Math.tan(alt * RAD)) : null
    },
    pole() {
      return Math.min(56, 204 / Math.max(1, this.shadow ?? 1))
    },
    tiles() {
      const s = this.day.sun
      const alt = this.now.sun.alt
      const shadow = alt > 0.5 ? 1 / Math.tan(alt * RAD) : null
      // the pole and its shadow in the Tide height unit (Settings › Units)
      const unit = this.$t(shortKey(this.units.tide))
      const range = (a, b) =>
        a != null && b != null ? `${this.skyClock(a, this.tz)} – ${this.skyClock(b, this.tz)}` : '—'
      const band = (a, b) => {
        if (a == null || b == null || b <= a) return null
        const from = this.x(this.minute(a))
        return { from, width: this.x(this.minute(b)) - from }
      }
      return [
        {
          key: 'shadow',
          label: this.$t('sky.sun.shadow'),
          value:
            shadow == null
              ? this.$t('sky.sun.noShadow')
              : shadow > 20
              ? this.$t('sky.sun.veryLong')
              : this.$t('sky.sun.times', { n: this.skyNumber(shadow, 1) }),
          sub:
            shadow == null
              ? this.$t('sky.sun.isDown')
              : this.$t(shadow > 20 ? 'sky.sun.poleOver' : 'sky.sun.pole', {
                  n: this.skyNumber(Math.min(shadow, 20), shadow > 20 ? 0 : 1),
                  unit
                })
        },
        {
          key: 'golden',
          label: this.$t('sky.sun.golden'),
          value: range(s.rise, s.goldenEnd),
          sub: this.$t('sky.sun.evening', { range: range(s.goldenStart, s.set) }),
          bands: [band(s.rise, s.goldenEnd), band(s.goldenStart, s.set)].filter(Boolean)
        },
        {
          key: 'blue',
          label: this.$t('sky.sun.blue'),
          value: range(s.civilDawn, s.blueEnd),
          sub: this.$t('sky.sun.evening', { range: range(s.blueStart, s.civilDusk) }),
          bands: [band(s.civilDawn, s.blueEnd), band(s.blueStart, s.civilDusk)].filter(Boolean)
        }
      ]
    },
    rows() {
      const s = this.day.sun
      const row = (key, t, dot, label) => ({
        key,
        t,
        dot,
        past: t != null && t < this.t,
        label: label ?? this.$t(`sky.sun.${key}`)
      })
      return [
        row('astroDawn', s.astroDawn, 'bg-moon-arc'),
        row('civilDawn', s.civilDawn, 'bg-primary'),
        row('sunrise', s.rise, 'bg-sun-arc'),
        row(
          'noon',
          s.noon?.t ?? null,
          'bg-sun',
          s.noon
            ? this.$t('sky.sun.noonHigh', { n: this.skyNumber(Math.round(s.noon.alt)) })
            : this.$t('sky.sun.noon')
        ),
        row('sunset', s.set, 'bg-sun-arc'),
        row('civilDusk', s.civilDusk, 'bg-primary'),
        row('astroDusk', s.astroDusk, 'bg-moon-arc')
      ]
    }
  },
  methods: {
    minute(t) {
      return minuteOfDay(t, this.tz)
    },
    /** % across and down the drawing */
    x(minute) {
      const [from, to] = this.range
      return ((minute - from) / (to - from)) * 100
    },
    y(alt) {
      return ((this.ceiling - alt) / (this.ceiling - FLOOR)) * 100
    },
    /** the sun's height at a minute, between the day's 10-minute points */
    altitude(minute) {
      const i = Math.min(143, Math.floor(minute / 10))
      const [a, b] = [this.day.pts[i][0], this.day.pts[i + 1][0]]
      return a + (b - a) * (minute / 10 - i)
    },
    curve(from, to) {
      const at = (m) =>
        `${(this.x(m) * 10).toFixed(1)},${(this.y(this.altitude(m)) * 10).toFixed(1)}`
      const mid = []
      for (let m = Math.floor(from / 10) * 10 + 10; m < to; m += 10) mid.push(at(m))
      return `M${[at(from), ...mid, at(to)].join(' L')}`
    }
  }
}
</script>
