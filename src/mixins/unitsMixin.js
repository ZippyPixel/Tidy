import { mapState } from 'pinia'
import useUnitStore from '@/stores/unit'
import { formatUnit, nameKey, shortKey } from '@/utils/units'

// The six unit codes (`units.temp`, `units.wind`, …) and their labels, for any component
// that shows a measurement. Values convert with utils/units; nothing branches on a group.
export default {
  computed: {
    ...mapState(useUnitStore, ['units'])
  },
  methods: {
    /** "km/h", "°C" */
    unitShort(code) {
      return this.$t(shortKey(code))
    },
    /** "kilometres per hour" */
    unitName(code) {
      return this.$t(nameKey(code))
    },
    /** a value already in the measure's chosen unit, rounded and in the locale's digits */
    unitNumber(measure, value) {
      return formatUnit(measure, this.units[measure], value)
    }
  }
}
