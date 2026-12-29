<template>
  <div
    data-time-bar
    class="relative grid min-w-0 grid-cols-1 gap-x-4 gap-y-2 p-3 md:grid-cols-[minmax(0,1fr)_auto] md:p-4 md:pb-3 lg:grid-cols-[auto_auto_minmax(0,1fr)]"
  >
    <!-- The controls at full size; sky/TimeDock is the glass they are on. Phones stack: date,
         time, slider, jumps; md puts date and time side by side; from lg the jumps join them and
         the slider has the full width -->
    <div class="flex min-w-0 items-center gap-1 lg:w-[282px]">
      <button
        type="button"
        data-prev-day
        :aria-label="$t('sky.bar.previousDay')"
        :class="roundClass"
        @click="stepDay(-1)"
      >
        <AppIcon name="chevron-left" :size="18" :stroke-width="2" />
      </button>
      <button
        ref="dateButton"
        type="button"
        data-date
        aria-haspopup="dialog"
        :aria-expanded="String(calendarOpen)"
        class="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-lg px-3 text-left outline-ring hover:bg-foreground/[0.06] focus-visible:outline focus-visible:outline-2"
        @click="calendarOpen = !calendarOpen"
      >
        <AppIcon name="calendar" :size="18" class="flex-none text-muted-foreground" />
        <span class="flex min-w-0 flex-col items-start">
          <span data-date-text class="whitespace-nowrap text-base font-semibold leading-5">{{
            dateText
          }}</span>
          <span
            data-date-tag
            class="text-xs leading-4"
            :class="dayOffset === 0 ? 'font-semibold text-primary' : 'text-muted-foreground'"
          >
            {{ dateTag }}
          </span>
        </span>
      </button>
      <button
        type="button"
        data-next-day
        :aria-label="$t('sky.bar.nextDay')"
        :class="roundClass"
        @click="stepDay(1)"
      >
        <AppIcon name="chevron-right" :size="18" :stroke-width="2" />
      </button>
    </div>

    <div class="flex min-w-0 items-center gap-2">
      <div
        role="group"
        :aria-label="$t('sky.bar.time')"
        class="flex h-12 items-center rounded-lg bg-foreground/[0.06] px-1"
      >
        <input
          ref="hour"
          data-hour
          inputmode="numeric"
          maxlength="2"
          :aria-label="$t('sky.bar.hour')"
          :value="hourText"
          :class="digitClass"
          @input="onHour"
          @blur="blurHour"
          @keydown="stepKey($event, 60)"
          @focus="$event.target.select()"
        />
        <span
          aria-hidden="true"
          class="pb-[3px] text-2xl font-medium leading-none text-muted-foreground"
          >:</span
        >
        <input
          ref="minute"
          data-minute
          inputmode="numeric"
          maxlength="2"
          :aria-label="$t('sky.bar.minute')"
          :value="minuteText"
          :class="digitClass"
          @input="onMinute"
          @blur="blurMinute"
          @keydown="stepKey($event, 1)"
          @focus="$event.target.select()"
        />
      </div>
      <div
        role="group"
        :aria-label="$t('sky.bar.amPm')"
        class="sky-toggle relative grid h-12 grid-cols-2 rounded-lg bg-foreground/[0.06] p-1"
        :style="{ '--pad': '4px', '--index': pm ? 1 : 0 }"
      >
        <span
          aria-hidden="true"
          class="tidy-toggle-thumb pointer-events-none absolute rounded-[calc(var(--radius)-4px)]"
        />
        <button
          type="button"
          data-am
          :aria-pressed="String(!pm)"
          :class="segmentClass(!pm)"
          @click="setHalf(false)"
        >
          {{ amLabel }}
        </button>
        <button
          type="button"
          data-pm
          :aria-pressed="String(pm)"
          :class="segmentClass(pm)"
          @click="setHalf(true)"
        >
          {{ pmLabel }}
        </button>
      </div>
      <!-- Live and Back to now share one grid cell, so nothing moves when they swap. On phones it
           has the rest of the row, and a longer language takes two lines -->
      <div data-live-slot class="inline-grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] md:flex-none">
        <span
          data-live
          :aria-hidden="String(!live)"
          class="flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-accent-foreground [grid-area:1/1] md:px-4"
          :class="{ invisible: !live }"
        >
          <span aria-hidden="true" class="size-2 rounded-full bg-primary" />{{ $t('sky.bar.live') }}
        </span>
        <button
          type="button"
          data-back-to-now
          :aria-hidden="String(live)"
          :tabindex="live ? -1 : undefined"
          class="flex h-12 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-sm font-semibold leading-[18px] text-primary-foreground outline-ring [grid-area:1/1] hover:shadow-[inset_0_0_0_999px_hsl(var(--primary-foreground)/0.12)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 md:whitespace-nowrap md:px-4"
          :class="{ invisible: live }"
          @click="$emit('live')"
        >
          <AppIcon
            name="rotate-ccw"
            :size="16"
            :stroke-width="2"
            class="flex-none max-[379px]:hidden max-[351px]:block"
          />
          <span class="max-[351px]:sr-only">{{ $t('sky.bar.backToNow') }}</span>
        </button>
      </div>
    </div>

    <TimeSlider
      class="min-w-0 md:col-span-2 lg:col-span-3 lg:row-start-2"
      :minute="minute"
      :sun="day.sun"
      :sun-up="sunUp"
      :tz="tz"
      :time-text="timeText"
      @preview="$emit('preview', $event == null ? null : atMinute(t, tz, $event))"
      @commit="setMinutes"
    />

    <div
      role="group"
      :aria-label="$t('sky.bar.jumpTo')"
      class="sky-fade-x -mx-3 flex min-w-0 items-center overflow-x-auto px-3 scrollbar-hide md:col-span-2 md:mx-0 md:px-0 lg:col-span-1 lg:col-start-3 lg:row-start-1"
    >
      <button
        v-for="jump in jumps"
        :key="jump.key"
        type="button"
        data-jump
        class="inline-flex h-11 flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] outline-ring first:ml-auto last:mr-auto hover:bg-foreground/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 lg:last:mr-0"
        @click="$emit('commit', jump.t)"
      >
        <span class="font-medium">{{ $t(`sky.jump.${jump.key}`) }}</span>
        <span class="tabular-nums text-muted-foreground">{{ jump.text }}</span>
      </button>
    </div>

    <!-- the calendar: a 336px popover over the date button, or a bottom sheet where the screen is
         too narrow or too short for it -->
    <template v-if="mounted">
      <Popover v-if="popoverFits" :open="calendarOpen" @update:open="calendarOpen = $event">
        <PopoverContent
          :reference="$refs.dateButton"
          align="start"
          :side-offset="8"
          class="w-[336px] rounded-tile p-3"
          :aria-label="$t('sky.calendar.label')"
          @interact-outside="keepOpenOnTrigger"
          @close-auto-focus.prevent="$refs.dateButton?.focus()"
        >
          <SkyCalendar :sky="sky" :t="t" :now="now" :tz="tz" @pick="pickDay" @today="pickToday" />
        </PopoverContent>
      </Popover>
      <Drawer v-else :open="calendarOpen" @update:open="calendarOpen = $event">
        <DrawerContent
          :aria-label="$t('sky.calendar.label')"
          @close-auto-focus.prevent="$refs.dateButton?.focus()"
        >
          <div
            class="min-h-0 overflow-y-auto overscroll-contain pb-[calc(16px+env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] pt-3"
          >
            <SkyCalendar
              class="md:mx-auto md:max-w-md"
              :sky="sky"
              :t="t"
              :now="now"
              :tz="tz"
              @pick="pickDay"
              @today="pickToday"
            />
          </div>
        </DrawerContent>
      </Drawer>
    </template>
  </div>
</template>

<script>
import { useMediaQuery } from '@vueuse/core'
import AppIcon from '@/components/common/AppIcon.vue'
import { Drawer, DrawerContent } from '@/components/ui/drawer'
import { Popover, PopoverContent } from '@/components/ui/popover'
import { currentIntlTag } from '@/i18n'
import skyMixin from '@/mixins/skyMixin'
import { atMinute, daysBetween, parts, shiftDays, wallToT } from '@/utils/sky'
import SkyCalendar from './SkyCalendar.vue'
import TimeSlider from './TimeSlider.vue'

// The calendar opens upwards from the bar at the foot of the screen, so its popover needs room for
// both: 662px while the bar has its jumps in a row of their own (md), 610px from lg
const POPOVER_FITS =
  '(min-width: 768px) and (min-height: 670px), (min-width: 1024px) and (min-height: 618px)'

const pad = (n) => String(n).padStart(2, '0')

export default {
  name: 'TimeBar',
  components: { AppIcon, Drawer, DrawerContent, Popover, PopoverContent, SkyCalendar, TimeSlider },
  mixins: [skyMixin],
  props: {
    /** the chosen instant (or now, when live) */
    t: { type: Number, required: true },
    now: { type: Number, required: true },
    tz: { type: String, required: true },
    live: { type: Boolean, default: true },
    sky: { type: Object, required: true },
    /** sky.day() and sky.ahead() for the chosen day */
    day: { type: Object, required: true },
    ahead: { type: Object, required: true },
    sunUp: { type: Boolean, default: false },
    /** shrunk to the small bar: nothing of it may stay open */
    folded: { type: Boolean, default: false }
  },
  emits: ['commit', 'preview', 'live', 'calendar'],
  setup() {
    return { popoverFits: useMediaQuery(POPOVER_FITS) }
  },
  data() {
    return {
      mounted: false,
      calendarOpen: false,
      // what is being typed, until it is applied or reverted
      editHour: null,
      editMinute: null,
      roundClass:
        'flex size-11 flex-none items-center justify-center rounded-full outline-ring hover:bg-foreground/[0.06] focus-visible:outline focus-visible:outline-2',
      digitClass:
        'h-10 w-[38px] rounded-lg bg-transparent p-0 text-center text-2xl font-medium leading-10 tabular-nums outline-ring focus-visible:outline focus-visible:outline-2 md:w-11'
    }
  },
  computed: {
    clock() {
      return parts(this.t, this.tz)
    },
    minute() {
      return this.clock.h * 60 + this.clock.mi
    },
    pm() {
      return this.clock.h >= 12
    },
    hourText() {
      return this.editHour ?? pad(this.clock.h % 12 || 12)
    },
    minuteText() {
      return this.editMinute ?? pad(this.clock.mi)
    },
    timeText() {
      return this.skyClock(this.t, this.tz)
    },
    dayOffset() {
      return daysBetween(this.now, this.t, this.tz)
    },
    dateText() {
      return this.skyDate(this.t, this.tz, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
    },
    dateTag() {
      const n = this.dayOffset
      if (n === 0) return this.$t('sky.bar.today')
      if (n === 1) return this.$t('sky.bar.tomorrow')
      if (n === -1) return this.$t('sky.bar.yesterday')
      const count = this.skyNumber(Math.abs(n))
      return n > 0
        ? this.$t('sky.bar.daysAhead', { n: count }, n)
        : this.$t('sky.bar.daysAgo', { n: count }, -n)
    },
    amLabel() {
      return this.dayPeriod(6)
    },
    pmLabel() {
      return this.dayPeriod(18)
    },
    jumps() {
      const { sun, moon } = this.day
      const short = (t) => this.skyDate(t, this.tz, { month: 'short', day: 'numeric' })
      const full = this.ahead.quarters.find((q) => q.quarter === 2)
      const fresh = this.ahead.quarters.find((q) => q.quarter === 0)
      return [
        sun.rise != null && { key: 'sunrise', t: sun.rise },
        sun.noon && { key: 'solarNoon', t: sun.noon.t },
        sun.set != null && { key: 'sunset', t: sun.set },
        moon.rise != null && { key: 'moonrise', t: moon.rise },
        full && { key: 'fullMoon', t: full.t, text: short(full.t) },
        fresh && { key: 'newMoon', t: fresh.t, text: short(fresh.t) }
      ]
        .filter(Boolean)
        .map((j) => ({ ...j, text: j.text ?? this.skyClock(j.t, this.tz) }))
    }
  },
  watch: {
    calendarOpen(open) {
      this.$emit('calendar', open)
    },
    folded(folded) {
      if (folded) this.calendarOpen = false
    }
  },
  mounted() {
    this.mounted = true
  },
  methods: {
    atMinute,
    dayPeriod(hour) {
      const f = new Intl.DateTimeFormat(currentIntlTag(), {
        hour: 'numeric',
        hour12: true,
        timeZone: 'UTC'
      })
      return (
        f.formatToParts(Date.UTC(2026, 0, 1, hour)).find((p) => p.type === 'dayPeriod')?.value ??
        (hour < 12 ? 'AM' : 'PM')
      )
    },
    setMinutes(m) {
      this.editHour = null
      this.editMinute = null
      this.$emit('commit', atMinute(this.t, this.tz, m))
      // a revert to the same value doesn't re-render on its own
      this.$forceUpdate()
    },
    stepDay(n) {
      this.$emit('commit', shiftDays(this.t, this.tz, n))
    },
    setHalf(pm) {
      if (pm !== this.pm) this.setMinutes(this.minute + (pm ? 720 : -720))
    },
    // typed time: digits only; the hour moves on after two digits or a first digit above 2;
    // 13–23 is read as 24-hour; anything else reverts
    onHour(event) {
      const v = event.target.value.replace(/\D/g, '').slice(0, 2)
      if (v.length === 2 || (v.length === 1 && Number(v) > 2)) {
        this.commitHour(v)
        this.$refs.minute?.focus()
      } else {
        this.editHour = v
        event.target.value = v
      }
    },
    onMinute(event) {
      const v = event.target.value.replace(/\D/g, '').slice(0, 2)
      if (v.length === 2) this.commitMinute(v)
      else {
        this.editMinute = v
        event.target.value = v
      }
    },
    blurHour() {
      if (this.editHour != null) this.commitHour(this.editHour)
    },
    blurMinute() {
      if (this.editMinute != null) this.commitMinute(this.editMinute)
    },
    /** take a half-typed time out of its field, so that leaving the field doesn't apply it */
    dropTyped() {
      const typed = { hour: this.editHour, minute: this.editMinute }
      this.editHour = null
      this.editMinute = null
      return typed
    },
    applyTyped({ hour, minute }) {
      if (hour != null) this.commitHour(hour)
      if (minute != null) this.commitMinute(minute)
    },
    commitHour(v) {
      const n = Number(v)
      let h = null
      if (v !== '' && !Number.isNaN(n)) {
        if (n >= 13 && n <= 23) h = n
        else if (n === 0) h = 0
        else if (n <= 12) h = (n % 12) + (this.pm ? 12 : 0)
      }
      if (h == null) {
        this.editHour = null
        this.$forceUpdate()
      } else this.setMinutes(h * 60 + this.clock.mi)
    },
    commitMinute(v) {
      const n = Number(v)
      if (v === '' || Number.isNaN(n) || n > 59) {
        this.editMinute = null
        this.$forceUpdate()
      } else this.setMinutes(this.clock.h * 60 + n)
    },
    stepKey(event, mins) {
      if (event.key === 'Enter') {
        event.target.blur()
        return
      }
      const d = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0
      if (!d) return
      event.preventDefault()
      this.setMinutes((this.minute + d * mins + 1440) % 1440)
    },
    segmentClass(on) {
      return [
        'tidy-toggle-option relative h-10 w-10 rounded-[calc(var(--radius)-4px)] text-sm font-semibold outline-ring focus-visible:outline focus-visible:outline-2 md:w-12',
        on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
      ]
    },
    // picking a day keeps the time of day
    pickDay(cell) {
      this.calendarOpen = false
      this.$emit(
        'commit',
        wallToT(Date.UTC(cell.y, cell.mo, cell.d) + this.minute * 60000, this.tz)
      )
    },
    pickToday() {
      const p = parts(this.now, this.tz)
      this.pickDay({ y: p.y, mo: p.mo, d: p.d })
    },
    keepOpenOnTrigger(event) {
      if (this.$refs.dateButton?.contains(event.target)) event.preventDefault()
    }
  }
}
</script>
