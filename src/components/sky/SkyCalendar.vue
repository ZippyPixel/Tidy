<template>
  <div data-calendar class="flex flex-col">
    <!-- design/TidySky calendar: the moon's phase under every day, a ring on today, the chosen day
         filled. The title opens the year's months, and from there the years -->
    <div class="flex items-center justify-between gap-2">
      <button
        type="button"
        data-cal-prev
        :aria-label="$t(`sky.calendar.previous${unit}`)"
        :aria-disabled="canShift(-1) ? undefined : 'true'"
        :class="navClass"
        @click="shift(-1)"
      >
        <AppIcon name="chevron-left" :size="18" :stroke-width="2" />
      </button>
      <button
        type="button"
        data-cal-open
        :aria-label="$t(`sky.calendar.${titleAction}`, { title })"
        class="flex h-10 items-center gap-1 whitespace-nowrap rounded-full pl-4 pr-3 text-[15px] font-semibold outline-ring hover:bg-foreground/[0.06] focus-visible:outline focus-visible:outline-2"
        @click="nextView"
      >
        <span data-cal-title aria-live="polite" class="tabular-nums">{{ title }}</span>
        <AppIcon
          :name="view === 'years' ? 'chevron-up' : 'chevron-down'"
          :size="16"
          :stroke-width="2"
          class="flex-none text-muted-foreground"
        />
      </button>
      <button
        type="button"
        data-cal-next
        :aria-label="$t(`sky.calendar.next${unit}`)"
        :aria-disabled="canShift(1) ? undefined : 'true'"
        :class="navClass"
        @click="shift(1)"
      >
        <AppIcon name="chevron-right" :size="18" :stroke-width="2" />
      </button>
    </div>
    <!-- one height for all three: the weekdays, six weeks and the gaps between them -->
    <div ref="grid" data-cal-grid class="mt-2 h-[calc(276px+2.25rem)]">
      <div v-if="view === 'days'" class="grid grid-cols-7 gap-0.5">
        <span
          v-for="(d, i) in weekdays"
          :key="i"
          aria-hidden="true"
          class="flex h-6 items-center justify-center text-xs font-medium text-muted-foreground"
          >{{ d }}</span
        >
        <button
          v-for="cell in cells"
          :key="cell.u"
          type="button"
          data-day
          :aria-label="cell.aria"
          :aria-pressed="String(cell.selected)"
          :aria-current="cell.today ? 'date' : undefined"
          class="h-[46px] flex-col gap-[3px]"
          :class="[
            cellClass(cell),
            cell.selected || cell.inMonth ? '' : 'text-muted-foreground opacity-[0.55]'
          ]"
          @click="$emit('pick', cell)"
        >
          <span class="text-sm leading-4 tabular-nums">{{ skyNumber(cell.d) }}</span>
          <svg viewBox="-6 -6 12 12" width="12" height="12" aria-hidden="true" class="block">
            <circle
              r="5"
              :class="
                cell.selected ? 'fill-[hsl(var(--primary-foreground)/0.35)]' : 'fill-moon-shadow'
              "
            />
            <path
              :d="cell.glyph"
              :class="cell.selected ? 'fill-primary-foreground' : 'fill-moon-lit'"
            />
          </svg>
        </button>
      </div>
      <div v-else-if="view === 'months'" class="grid h-full grid-cols-3 grid-rows-4 gap-0.5">
        <button
          v-for="cell in months"
          :key="cell.mo"
          type="button"
          data-month
          :aria-label="cell.aria"
          :aria-pressed="String(cell.selected)"
          :aria-current="cell.today ? 'date' : undefined"
          class="text-sm"
          :class="cellClass(cell)"
          @click="chooseMonth(cell.mo)"
        >
          {{ cell.text }}
        </button>
      </div>
      <div v-else class="grid h-full grid-cols-3 grid-rows-4 gap-0.5">
        <button
          v-for="cell in years"
          :key="cell.y"
          type="button"
          data-year
          :disabled="cell.off"
          :aria-pressed="String(cell.selected)"
          :aria-current="cell.today ? 'date' : undefined"
          class="text-sm tabular-nums disabled:pointer-events-none disabled:opacity-40"
          :class="cellClass(cell)"
          @click="chooseYear(cell.y)"
        >
          {{ cell.text }}
        </button>
      </div>
    </div>
    <div class="mt-2 flex items-center justify-between gap-2 border-t pt-2">
      <span
        data-cal-note
        class="text-xs text-muted-foreground"
        :class="{ invisible: view !== 'days' }"
        >{{ $t('sky.calendar.note') }}</span
      >
      <button
        type="button"
        data-cal-today
        class="h-9 rounded-full px-3 text-sm font-semibold text-primary outline-ring hover:bg-foreground/5 focus-visible:outline focus-visible:outline-2"
        @click="$emit('today')"
      >
        {{ $t('sky.bar.today') }}
      </button>
    </div>
  </div>
</template>

<script>
import AppIcon from '@/components/common/AppIcon.vue'
import { currentIntlTag } from '@/i18n'
import skyMixin from '@/mixins/skyMixin'
import { moonLitPath } from '@/utils/astro'
import { parts } from '@/utils/sky'

// Further off than this the Earth's rotation can't be told well enough for times to the minute.
// A link can still open a date outside these years; the arrows then lead back to them.
const MIN_YEAR = 1900
const MAX_YEAR = 2100
const YEARS_SHOWN = 12

/** what each view's arrows step by and what its title does, as i18n keys, and the view it opens */
const VIEWS = {
  days: { unit: 'Month', action: 'chooseMonth', next: 'months' },
  months: { unit: 'Year', action: 'chooseYear', next: 'years' },
  years: { unit: 'Years', action: 'backToDays', next: 'days' }
}

export default {
  name: 'SkyCalendar',
  components: { AppIcon },
  mixins: [skyMixin],
  props: {
    /** createSky() for the place */
    sky: { type: Object, required: true },
    /** the chosen instant and now */
    t: { type: Number, required: true },
    now: { type: Number, required: true },
    tz: { type: String, required: true }
  },
  emits: ['pick', 'today'],
  data() {
    const p = parts(this.t, this.tz)
    return {
      view: 'days',
      month: { y: p.y, mo: p.mo },
      /** the first of the years shown */
      firstYear: 0,
      navClass:
        'flex size-10 flex-none items-center justify-center rounded-full outline-ring hover:bg-foreground/[0.06] focus-visible:outline focus-visible:outline-2 aria-disabled:pointer-events-none aria-disabled:opacity-40'
    }
  },
  computed: {
    unit() {
      return VIEWS[this.view].unit
    },
    titleAction() {
      return VIEWS[this.view].action
    },
    chosen() {
      return parts(this.t, this.tz)
    },
    today() {
      return parts(this.now, this.tz)
    },
    title() {
      if (this.view === 'months') return this.yearText(this.month.y)
      if (this.view === 'years')
        return `${this.yearText(this.firstYear)} – ${this.yearText(
          this.firstYear + YEARS_SHOWN - 1
        )}`
      return new Intl.DateTimeFormat(currentIntlTag(), {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC'
      }).format(Date.UTC(this.month.y, this.month.mo, 1))
    },
    weekdays() {
      const f = new Intl.DateTimeFormat(currentIntlTag(), { weekday: 'narrow', timeZone: 'UTC' })
      // 2026-11-01 is a Sunday
      return Array.from({ length: 7 }, (_, i) => f.format(Date.UTC(2026, 10, 1 + i)))
    },
    cells() {
      const same = (c, p) => c.y === p.y && c.mo === p.mo && c.d === p.d
      const long = new Intl.DateTimeFormat(currentIntlTag(), {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC'
      })
      return this.sky.month(this.month.y, this.month.mo).map((c) => ({
        ...c,
        inMonth: c.mo === this.month.mo,
        selected: same(c, this.chosen),
        today: same(c, this.today),
        glyph: moonLitPath(5, Math.max(0.03, c.k), c.wax),
        aria: this.$t('sky.calendar.day', {
          date: long.format(c.u),
          lit: this.skyNumber(Math.round(c.k * 100))
        })
      }))
    },
    months() {
      const { y } = this.month
      const format = (options) =>
        new Intl.DateTimeFormat(currentIntlTag(), { ...options, timeZone: 'UTC' })
      const short = format({ month: 'short' })
      const long = format({ month: 'long', year: 'numeric' })
      return Array.from({ length: 12 }, (_, mo) => ({
        mo,
        text: short.format(Date.UTC(y, mo, 1)),
        aria: long.format(Date.UTC(y, mo, 1)),
        selected: y === this.chosen.y && mo === this.chosen.mo,
        today: y === this.today.y && mo === this.today.mo
      }))
    },
    years() {
      return Array.from({ length: YEARS_SHOWN }, (_, i) => {
        const y = this.firstYear + i
        return {
          y,
          text: this.yearText(y),
          off: y < MIN_YEAR || y > MAX_YEAR,
          selected: y === this.chosen.y,
          today: y === this.today.y
        }
      })
    }
  },
  methods: {
    yearText(y) {
      return new Intl.DateTimeFormat(currentIntlTag(), { year: 'numeric', timeZone: 'UTC' }).format(
        Date.UTC(y, 0, 1)
      )
    },
    /** a day, a month or a year: filled when chosen, ringed when it is now */
    cellClass({ selected, today }) {
      return [
        'flex items-center justify-center rounded-[10px] outline-ring hover:shadow-[inset_0_0_0_999px_hsl(var(--foreground)/0.07)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2',
        selected ? 'bg-primary text-primary-foreground' : '',
        today && !selected ? 'shadow-[inset_0_0_0_1.5px_hsl(var(--primary))]' : '',
        today || selected ? 'font-bold' : 'font-normal'
      ]
    },
    /** where an arrow leads: the month or the first year to show, and the years that covers */
    step(n) {
      if (this.view === 'years') {
        const firstYear = this.firstYear + n * YEARS_SHOWN
        return { to: { firstYear }, from: firstYear, until: firstYear + YEARS_SHOWN - 1 }
      }
      const { y, mo } = this.month
      const d = new Date(Date.UTC(y, mo + (this.view === 'months' ? 12 * n : n), 1))
      const year = d.getUTCFullYear()
      return { to: { month: { y: year, mo: d.getUTCMonth() } }, from: year, until: year }
    },
    canShift(n) {
      const { from, until } = this.step(n)
      return n < 0 ? until >= MIN_YEAR : from <= MAX_YEAR
    },
    shift(n) {
      if (this.canShift(n)) Object.assign(this, this.step(n).to)
    },
    nextView() {
      this.view = VIEWS[this.view].next
      if (this.view === 'years')
        this.firstYear = Math.floor(this.month.y / YEARS_SHOWN) * YEARS_SHOWN
    },
    chooseYear(y) {
      this.month = { y, mo: this.month.mo }
      this.view = 'months'
      this.focusCell(this.month.mo)
    },
    chooseMonth(mo) {
      this.month = { y: this.month.y, mo }
      this.view = 'days'
      this.focusCell(this.cells.findIndex((c) => c.inMonth))
    },
    /** the pressed button goes with its grid: the focus moves on to the grid that replaces it */
    async focusCell(index) {
      await this.$nextTick()
      this.$refs.grid?.querySelectorAll('button')[index]?.focus({ preventScroll: true })
    }
  }
}
</script>
