<template>
  <!-- A calm list: name, what it means now, time. The current prayer is the only one marked, with
       a line for how much of its time has gone. -->
  <SkySection
    data-prayer-section
    :title="$t('sky.prayer.title')"
    inner-class="grid gap-x-10 gap-y-8 lg:grid-cols-12"
  >
    <template #heading="{ titleId }">
      <div class="sky-reveal lg:col-span-4 lg:col-start-1 lg:row-start-1">
        <SkyHeading :id="titleId" :title="$t('sky.prayer.title')" />
        <p
          data-prayer-day
          class="mt-3 text-[15px] leading-[23px] tabular-nums text-muted-foreground"
        >
          {{ dayLine }}
        </p>
      </div>
    </template>

    <div class="sky-reveal lg:col-span-8 lg:col-start-5 lg:row-span-2 lg:row-start-1">
      <div
        v-for="row in rows"
        :key="row.key"
        data-prayer
        :aria-current="row.current ? 'time' : undefined"
        class="relative grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 border-t py-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_8rem] md:py-5"
        :class="row.muted ? 'text-muted-foreground' : ''"
      >
        <span
          class="text-[clamp(1.25rem,1.1rem+0.7vw,1.625rem)] leading-7 tracking-[-0.01em]"
          :class="row.current ? 'font-semibold' : 'font-medium'"
          >{{ $t(`sky.prayer.${row.key}`) }}</span
        >
        <span
          class="text-[15px] leading-[22px] tabular-nums max-md:row-start-2"
          :class="
            row.current
              ? 'font-semibold text-primary'
              : row.next
              ? 'text-foreground'
              : 'text-muted-foreground'
          "
          >{{ row.sub }}</span
        >
        <span
          class="whitespace-nowrap text-right text-[clamp(1.25rem,1.1rem+0.7vw,1.625rem)] leading-7 tracking-[-0.01em] tabular-nums"
          :class="row.current ? 'font-semibold' : 'font-medium'"
          >{{ skyClock(row.t, tz) }}</span
        >
        <span
          v-if="row.current"
          aria-hidden="true"
          data-prayer-progress
          class="absolute -top-px left-0 h-0.5 rounded-full bg-primary"
          :style="{ width: `${(progress * 100).toFixed(1)}%` }"
        />
      </div>
    </div>
    <div
      class="sky-reveal flex flex-col gap-4 lg:col-span-4 lg:col-start-1 lg:row-start-2 lg:self-end"
    >
      <PrayerSettings />
    </div>
  </SkySection>
</template>

<script>
import { mapStores } from 'pinia'
import skyMixin from '@/mixins/skyMixin'
import usePrayerStore from '@/stores/prayer'
import { dayStartAt, nextDayStart } from '@/utils/sky'
import PrayerSettings from './PrayerSettings.vue'
import SkyHeading from './SkyHeading.vue'
import SkySection from './SkySection.vue'

const ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

export default {
  name: 'PrayerTimes',
  components: { PrayerSettings, SkyHeading, SkySection },
  mixins: [skyMixin],
  props: {
    t: { type: Number, required: true },
    tz: { type: String, required: true },
    sky: { type: Object, required: true },
    /** start of the chosen local day */
    ds: { type: Number, required: true }
  },
  computed: {
    ...mapStores(usePrayerStore),
    times() {
      return this.sky.prayer(this.ds, this.prayerStore.method, this.prayerStore.hanafi)
    },
    tomorrow() {
      return this.sky.prayer(
        nextDayStart(this.ds, this.tz),
        this.prayerStore.method,
        this.prayerStore.hanafi
      )
    },
    yesterday() {
      return this.sky.prayer(
        dayStartAt(this.ds, this.tz, -1),
        this.prayerStore.method,
        this.prayerStore.hanafi
      )
    },
    /**
     * The prayer whose time (waqt) the chosen instant falls in: Fajr runs from dawn to sunrise,
     * Dhuhr to Asr, Asr to sunset, Maghrib to Isha, and Isha to the next dawn, so before Fajr
     * it is still last night's Isha. Sunrise to Dhuhr is no prayer's time. Missing times (high
     * latitudes) drop out and the period before them runs on to the next known one.
     * Returns { key, start, end, lastNight } or null.
     */
    current() {
      const marks = [
        { key: 'isha', t: this.yesterday.isha, lastNight: true },
        ...ORDER.map((key) => ({ key, t: this.times[key] })),
        { key: 'fajr', t: this.tomorrow.fajr }
      ].filter((m) => m.t != null)
      let i = -1
      while (i + 1 < marks.length && marks[i + 1].t <= this.t) i++
      const mark = marks[i]
      if (!mark || mark.key === 'sunrise' || i === marks.length - 1) return null
      return { key: mark.key, start: mark.t, end: marks[i + 1].t, lastNight: !!mark.lastNight }
    },
    /** how much of the current prayer's time has gone, 0–1 */
    progress() {
      const { start, end } = this.current
      return Math.max(0, Math.min(1, (this.t - start) / (end - start)))
    },
    // the next prayer to begin today (sunrise only ends Fajr, so it is never "next")
    nextKey() {
      return (
        ORDER.find(
          (key) => key !== 'sunrise' && this.times[key] != null && this.times[key] > this.t
        ) ?? null
      )
    },
    rows() {
      const cur = this.current
      return ORDER.map((key) => {
        const t = this.times[key]
        const current = cur?.key === key
        // between sunrise and Dhuhr no prayer is due: count down to Dhuhr instead
        const next = !cur && key === this.nextKey
        const left = current && this.skyDuration(cur.end - this.t)
        return {
          key,
          t,
          current,
          next,
          muted: !current && (key === 'sunrise' || (t != null && t <= this.t)),
          sub: current
            ? this.$t(cur.lastNight ? 'sky.prayer.lastNightLeft' : 'sky.prayer.nowLeft', {
                in: left
              })
            : next
            ? this.$t('sky.prayer.nextIn', { in: this.skyDuration(t - this.t) })
            : this.$t(`sky.prayer.sub.${key}`)
        }
      })
    },
    dayLine() {
      if (!this.nextKey && this.tomorrow.fajr != null)
        return this.$t('sky.prayer.fajrTomorrow', {
          time: this.skyClock(this.tomorrow.fajr, this.tz)
        })
      return this.skyDate(this.t, this.tz, { weekday: 'short', month: 'short', day: 'numeric' })
    }
  }
}
</script>
