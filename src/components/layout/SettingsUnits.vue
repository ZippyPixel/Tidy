<template>
  <div class="flex flex-col text-base">
    <!-- Settings › Units (design/TidyUnits, units/SPEC.md §7). The group control sets all
         six rows; a row sets one unit and selects Custom. Rows are a fixed 56px and the
         helper always keeps two lines, so nothing moves when the choice changes. -->
    <div class="flex items-center gap-0.5" :class="sheet ? 'h-12 pr-1' : 'mb-0.5 h-11'">
      <button
        type="button"
        data-units-back
        class="-ml-0.5 flex flex-none items-center justify-center rounded-full hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :class="sheet ? 'size-11' : 'size-10'"
        :aria-label="$t('units.back')"
        @click="$emit('back')"
      >
        <AppIcon name="chevron-left" :size="20" />
      </button>
      <h2
        ref="title"
        tabindex="-1"
        class="min-w-0 flex-1 truncate font-semibold outline-none"
        :class="sheet ? 'text-lg leading-7' : 'text-base leading-6'"
      >
        {{ $t('units.title') }}
      </h2>
      <button
        v-if="sheet"
        type="button"
        class="flex size-11 flex-none items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :aria-label="$t('header.close')"
        @click="$emit('close')"
      >
        <AppIcon name="x" :size="20" />
      </button>
    </div>

    <div class="px-3 pt-1">
      <SegmentedControl
        data-units-group
        kind="radio"
        full-width
        :options="groupOptions"
        :model-value="system"
        :aria-label="$t('units.groupLabel')"
        :aria-describedby="helpId"
        @select="pickSystem"
      />
      <p
        :id="helpId"
        data-units-help
        class="mt-2 flex min-h-9 gap-1.5 px-0.5 text-[12.5px] leading-[18px] text-muted-foreground [&:lang(bn)]:min-h-[38px] [&:lang(bn)]:leading-[19px]"
      >
        <AppIcon :name="help.icon" :size="14" class="mt-0.5 flex-none" />
        <i18n-t v-if="help.country" keypath="units.help.setFor" tag="span" scope="global">
          <template #country>
            <b class="font-semibold text-foreground">{{ help.country }}</b>
          </template>
        </i18n-t>
        <span v-else>{{ $t(`units.help.${system}`) }}</span>
      </p>
    </div>

    <p
      :id="sectionId"
      class="px-3 pb-0.5 pt-1.5 text-[13px] font-medium leading-4 text-muted-foreground"
    >
      {{ $t('units.measurements') }}
    </p>
    <div role="group" :aria-labelledby="sectionId">
      <div
        v-for="(row, i) in rows"
        :key="row.measure"
        data-units-row
        class="flex h-14 items-center gap-3 px-3"
      >
        <span class="flex min-w-0 flex-1 flex-col">
          <span
            :id="row.labelId"
            class="truncate text-[15px] font-medium leading-5 [&:lang(bn)]:leading-[22px]"
            >{{ row.label }}</span
          >
          <span
            :id="row.sampleId"
            :ref="(el) => (sampleEls[row.measure] = el)"
            data-units-sample
            class="truncate text-xs leading-4 text-muted-foreground tabular-nums [&:lang(bn)]:leading-[18px]"
            >{{ row.sample }}</span
          >
        </span>
        <SegmentedControl
          kind="radio"
          tone="tonal"
          narrow
          class="w-[216px] flex-none max-[359px]:w-[184px]"
          :options="row.options"
          :model-value="row.value"
          :delay="cascade ? i * 30 : 0"
          :aria-labelledby="row.labelId"
          :aria-describedby="row.sampleId"
          @update:model-value="pickUnit(row.measure, $event)"
        />
      </div>
    </div>
  </div>
</template>

<script>
import { useId } from 'vue'
import { mapActions, mapState } from 'pinia'
import AppIcon from '@/components/common/AppIcon.vue'
import SegmentedControl from '@/components/common/SegmentedControl.vue'
import { currentIntlTag } from '@/i18n'
import useTidesStore from '@/stores/tides'
import useUnitStore from '@/stores/unit'
import useWeatherStore from '@/stores/weather'
import { prefersReducedMotion } from '@/utils/astro'
import { levelAt } from '@/utils/tides'
import {
  MEASURES,
  OPTIONS,
  SYSTEM_KEYS,
  formatUnit,
  nameKey,
  segmentKey,
  shortKey,
  toDistance,
  toPrecip,
  toPressure,
  toTemp,
  toTide,
  toWind
} from '@/utils/units'

// how long the group tap's top-to-bottom cascade lasts: 5 × 30ms delay + 200ms + slack
const CASCADE_MS = 520

function countryName(code) {
  try {
    return new Intl.DisplayNames([currentIntlTag()], { type: 'region' }).of(code) || code
  } catch {
    return code
  }
}

export default {
  name: 'SettingsUnits',
  components: { AppIcon, SegmentedControl },
  props: {
    /** the phone sheet (bigger header, ×) or the md+ popover */
    sheet: { type: Boolean, default: false }
  },
  emits: ['back', 'close'],
  setup() {
    const id = useId()
    return {
      helpId: `${id}-help`,
      sectionId: `${id}-section`,
      rowId: (measure, part) => `${id}-${measure}-${part}`
    }
  },
  data() {
    return { cascade: false, nowSec: Math.floor(Date.now() / 1000) }
  },
  created() {
    // not reactive: the sample <span>s, for the fade
    this.sampleEls = {}
    this.cascadeTimer = null
  },
  computed: {
    ...mapState(useUnitStore, ['system', 'units', 'setFor']),
    ...mapState(useWeatherStore, ['current', 'forecast']),
    ...mapState(useTidesStore, ['nearest']),
    groupOptions() {
      return SYSTEM_KEYS.map((key) => ({ value: key, label: this.$t(`units.systems.${key}`) }))
    },
    help() {
      if (this.setFor) return { icon: 'map-pin', country: countryName(this.setFor) }
      return { icon: this.system === 'custom' ? 'sliders-horizontal' : 'globe', country: null }
    },
    // today's value in each unit; null until there is one (then the unit's full name)
    values() {
      const u = this.units
      const c = this.current
      const day = this.forecast?.[0]?.day
      const tide = this.tideNow(this.nearest.data)
      return {
        temp: c ? toTemp(c.temp_c, c.temp_f, u.temp) : null,
        wind: c ? toWind(c.wind_kph, c.wind_mph, u.wind) : null,
        precip: day ? toPrecip(day.totalprecip_mm, day.totalprecip_in, u.precip) : null,
        distance: c ? toDistance(c.vis_km, c.vis_miles, u.distance) : null,
        pressure: c ? toPressure(c.pressure_mb, c.pressure_in, u.pressure) : null,
        tide: tide == null ? null : toTide(tide, u.tide)
      }
    },
    rows() {
      return MEASURES.map((measure) => {
        const code = this.units[measure]
        return {
          measure,
          value: code,
          label: this.$t(`units.measure.${measure}`),
          labelId: this.rowId(measure, 'label'),
          sampleId: this.rowId(measure, 'sample'),
          sample: this.sample(measure, code),
          options: OPTIONS[measure].map((o) => {
            const label = this.$t(segmentKey(o))
            const name = this.$t(nameKey(o))
            return { value: o, label, ariaLabel: name === label ? undefined : `${label}, ${name}` }
          })
        }
      })
    },
    samples() {
      return this.rows.map((r) => r.sample)
    }
  },
  watch: {
    // changed values fade in from 2px lower, with the row's cascade delay (SPEC §8)
    samples(next, prev) {
      if (prefersReducedMotion()) return
      this.$nextTick(() => {
        MEASURES.forEach((m, i) => {
          const el = this.sampleEls[m]
          if (!el?.animate || next[i] === prev[i]) return
          el.animate(
            [
              { opacity: 0, transform: 'translateY(2px)' },
              { opacity: 1, transform: 'none' }
            ],
            {
              duration: 180,
              delay: this.cascade ? i * 30 : 0,
              easing: 'cubic-bezier(0.2, 0, 0, 1)',
              fill: 'backwards'
            }
          )
        })
      })
    }
  },
  beforeUnmount() {
    clearTimeout(this.cascadeTimer)
  },
  methods: {
    ...mapActions(useUnitStore, ['setSystem', 'setUnit']),
    /** focus the title; SettingsMenu calls it when the page opens */
    focusTitle() {
      this.$refs.title?.focus({ preventScroll: true })
    },
    tideNow(data) {
      if (!data?.station || !data.timeline) return null
      const { start, stepSec, levels } = data.timeline
      if (this.nowSec < start || this.nowSec > start + (levels.length - 2) * stepSec) return null
      return levelAt(data, this.nowSec)
    },
    sample(measure, code) {
      const value = this.values[measure]
      if (value == null) {
        const name = this.$t(nameKey(code))
        return name.charAt(0).toLocaleUpperCase(currentIntlTag()) + name.slice(1)
      }
      const number = formatUnit(measure, code, value)
      const text =
        measure === 'temp'
          ? `${number}${this.$t(shortKey(code))}`
          : `${number} ${this.$t(shortKey(code))}`
      return this.$t(`units.sample.${measure}`, { value: text })
    },
    // a group tap moves all six rows, top to bottom; the group already in use just
    // confirms it (and drops "Set for …")
    pickSystem(system) {
      if (system !== this.system) {
        this.cascade = !prefersReducedMotion()
        clearTimeout(this.cascadeTimer)
        this.cascadeTimer = setTimeout(() => (this.cascade = false), CASCADE_MS)
      }
      this.setSystem(system)
    },
    // a row tap moves only that row (and the group thumb to Custom)
    pickUnit(measure, value) {
      this.cascade = false
      this.setUnit(measure, value)
    }
  }
}
</script>
