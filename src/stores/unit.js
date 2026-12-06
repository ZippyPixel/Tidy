import { defineStore } from 'pinia'
import { writePreferenceCookie } from '@/utils/preferences'
import {
  MEASURES,
  OPTIONS,
  SYSTEM_KEYS,
  UNITS_COOKIE_KEY,
  formatUnitsCookie,
  unitsOf
} from '@/utils/units'

// Settings › Units (design/units/SPEC.md §2). A group sets all six units; a row change
// selects Custom, which keeps its mix. `setFor` is the country while the group is still
// Tidy's first-visit pick; any change clears it. Saved in the tidy-units cookie.
export default defineStore('unit', {
  state: () => ({
    system: 'metric',
    custom: null,
    setFor: null
  }),
  getters: {
    /** `{ temp, wind, precip, distance, pressure, tide }`: the codes everything reads */
    units: (state) => unitsOf(state)
  },
  actions: {
    // called once by plugins/preferences.js
    setInitial({ system, custom = null, setFor = null }) {
      this.system = SYSTEM_KEYS.includes(system) ? system : 'metric'
      this.custom = custom
      this.setFor = setFor
    },
    // a group tap; the group already in use just confirms it
    setSystem(system) {
      if (!SYSTEM_KEYS.includes(system)) return
      if (system === 'custom' && !this.custom) this.custom = { ...this.units }
      this.system = system
      this.setFor = null
      this.save()
    },
    // a row tap: Custom, starting from the units on screen
    setUnit(measure, value) {
      if (!MEASURES.includes(measure) || !OPTIONS[measure].includes(value)) return
      this.custom = { ...this.units, [measure]: value }
      this.system = 'custom'
      this.setFor = null
      this.save()
    },
    save() {
      writePreferenceCookie(UNITS_COOKIE_KEY, formatUnitsCookie(this.$state))
    }
  }
})
