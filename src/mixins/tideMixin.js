import { mapState } from 'pinia'
import { DATE_FORMATS } from '@/constants/weather'
import { currentIntlTag } from '@/i18n'
import useUnitStore from '@/stores/unit'
import { heroDigits, metresToUnit, tideDurationParts } from '@/utils/tides'
import { kmTo, nameKey, shortKey } from '@/utils/units'

// Times in the station's zone, heights in the Tide height unit and station distances in
// the Distance unit (Settings › Units), for every tides component.
export default {
  computed: {
    ...mapState(useUnitStore, ['units']),
    /** the tide code, 'm' or 'ft' */
    unit() {
      return this.units.tide
    },
    tideUnit() {
      return this.$t(shortKey(this.unit))
    },
    /** "metres", for accessible names */
    tideUnitName() {
      return this.$t(nameKey(this.unit))
    },
    distanceUnit() {
      return this.$t(shortKey(this.units.distance))
    }
  },
  methods: {
    // to the minute, the way a tide table prints it: 6:39:40 reads 6:40
    tideClock(epoch, timeZone) {
      return new Intl.DateTimeFormat(currentIntlTag(), { ...DATE_FORMATS.CLOCK, timeZone }).format(
        Math.round(epoch / 60) * 60 * 1000
      )
    },
    tideDecimal(value, digits) {
      return new Intl.NumberFormat(currentIntlTag(), {
        useGrouping: false,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      }).format(value)
    },
    // distances and counts: "8,649"
    tideGrouped(value) {
      return new Intl.NumberFormat(currentIntlTag()).format(value)
    },
    // hero values: 2 decimals in metres, 1 in feet
    tideHeight(metres) {
      return this.tideDecimal(metresToUnit(metres, this.unit), heroDigits(this.unit))
    },
    // lists: 1 decimal in both
    tideShort(metres) {
      return this.tideDecimal(metresToUnit(metres, this.unit), 1)
    },
    // a station's distance (computed in km) in the chosen unit: one decimal under 10,
    // grouped digits from there ("8,649")
    tideDistance(km) {
      const value = kmTo(km, this.units.distance)
      return value < 10 ? this.tideDecimalUpTo(value, 1) : this.tideGrouped(Math.round(value))
    },
    tideDecimalUpTo(value, digits) {
      return new Intl.NumberFormat(currentIntlTag(), {
        useGrouping: false,
        maximumFractionDigits: digits
      }).format(value)
    },
    tideDuration(seconds) {
      const { hours, minutes } = tideDurationParts(seconds)
      if (!hours) return this.$t('tides.minutesOnly', { minutes: this.tideDecimal(minutes, 0) })
      return this.$t('tides.hoursMinutes', {
        hours: this.tideDecimal(hours, 0),
        minutes: new Intl.NumberFormat(currentIntlTag(), { minimumIntegerDigits: 2 }).format(minutes)
      })
    },
    // a 'YYYY-MM-DD' from the data, formatted as written: it is already the station's date
    tideDate(date, options) {
      const [y, m, d] = date.split('-').map(Number)
      return new Intl.DateTimeFormat(currentIntlTag(), { ...options, timeZone: 'UTC' }).format(Date.UTC(y, m - 1, d, 12))
    }
  }
}
