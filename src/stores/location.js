import { defineStore } from 'pinia'
import useWeatherStore from '@/stores/weather'
import { writePreferenceCookie } from '@/utils/preferences'
import {
  COORDS_COOKIE_KEY,
  DEFAULT_PLACE,
  PRECISE_COOKIE_KEY,
  formatCoordsCookie,
  formatPreciseCookie,
  placeQuery,
  roundTo2
} from '@/utils/startPlace'

function deleteCookie(name) {
  if (typeof document === 'undefined') return
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`
}

// One browser position, asked for only from a click or tap (or silently once the
// Permissions API says it is already granted). Resolves { lat, lon }.
function currentPosition() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('errors.geolocationUnsupported'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (error) => reject(error)
    )
  })
}

// Where this visit started and the Precise location setting. Seeded before render by
// plugins/startPlace.js (see utils/startPlace for the order).
export default defineStore('location', {
  state: () => ({
    precise: false, // Settings → Precise location (cookie tidy-precise)
    saved: null, // { lat, lon } of the last precise position, 2 decimals (cookie tidy-coords)
    // the IP position or Dhaka, { lat, lon, source: 'ip' | 'default' }: where the
    // dashboard goes without a precise position. Coordinates only, never the IP.
    fallback: { ...DEFAULT_PLACE, source: 'default' },
    source: 'default', // what the first forecast was for: share | precise | ip | default
    busy: false, // turning precise on: the prompt and the fetch
    error: null // an i18n key, shown under the Settings row
  }),
  getters: {
    // the forecast on screen is the IP guess (a search or locate changes lastQuery)
    approximate() {
      if (this.fallback?.source !== 'ip') return false
      const weather = useWeatherStore()
      const query = weather.pendingQuery ?? weather.lastQuery
      return query === placeQuery(this.fallback)
    }
  },
  actions: {
    setInitial({ precise, saved, fallback, source }) {
      this.precise = !!precise
      this.saved = saved || null
      if (fallback) this.fallback = fallback
      if (source) this.source = source
    },

    /** remember a precise position (the toggle, or the header's locate button) */
    rememberPosition(lat, lon) {
      if (!this.precise) return
      this.saved = { lat: roundTo2(lat), lon: roundTo2(lon) }
      writePreferenceCookie(COORDS_COOKIE_KEY, formatCoordsCookie(this.saved))
    },

    /** the user's own start place: the saved precise position, else the IP or Dhaka */
    startPlace() {
      return this.precise && this.saved ? this.saved : this.fallback
    },

    async goToStart() {
      const { lat, lon } = this.startPlace()
      await useWeatherStore().getWeatherByCoords(lat, lon)
    },

    /**
     * The locate button without location permission: show the IP place (or Dhaka). With
     * Precise location on, permission was revoked, so the setting goes off too, as on load.
     */
    async useFallback() {
      if (this.precise) {
        await this.disablePrecise()
        return
      }
      const weather = useWeatherStore()
      if ((weather.pendingQuery ?? weather.lastQuery) === placeQuery(this.fallback)) return
      await weather.getWeatherByCoords(this.fallback.lat, this.fallback.lon)
    },

    /** Settings toggle ON: the click is the gesture that may prompt */
    async enablePrecise() {
      if (this.busy) return false
      this.busy = true
      this.error = null
      this.precise = true
      try {
        const { lat, lon } = await currentPosition()
        writePreferenceCookie(PRECISE_COOKIE_KEY, formatPreciseCookie(true))
        this.rememberPosition(lat, lon)
        this.source = 'precise'
        await useWeatherStore().getWeatherByCoords(lat, lon)
        return true
      } catch (error) {
        console.error('Precise location failed:', error)
        this.precise = false
        this.saved = null
        writePreferenceCookie(PRECISE_COOKIE_KEY, formatPreciseCookie(false))
        deleteCookie(COORDS_COOKIE_KEY)
        this.error = 'errors.locationFailed'
        return false
      } finally {
        this.busy = false
      }
    },

    /** Settings toggle OFF (or permission revoked): forget the position, go back */
    async disablePrecise() {
      this.precise = false
      this.saved = null
      this.error = null
      writePreferenceCookie(PRECISE_COOKIE_KEY, formatPreciseCookie(false))
      deleteCookie(COORDS_COOKIE_KEY)
      try {
        await this.goToStart()
      } catch (error) {
        console.error('Fallback place failed to load:', error)
      }
    },

    async setPrecise(on) {
      if (on) return this.enablePrecise()
      await this.disablePrecise()
      return true
    },

    /**
     * After mount on a visit with precise ON. Never prompts: only the Permissions API's
     * answer decides. 'granted' refreshes the position silently, 'denied' (revoked)
     * turns the setting off and falls back; anything else leaves the saved place.
     */
    async checkPermission() {
      if (!this.precise) return
      let state
      try {
        state = (await navigator.permissions.query({ name: 'geolocation' })).state
      } catch {
        return // no Permissions API: keep the saved place, do not prompt
      }
      if (state === 'denied') {
        await this.disablePrecise()
        return
      }
      if (state !== 'granted') return
      try {
        const { lat, lon } = await currentPosition()
        const before = this.saved && placeQuery(this.saved)
        this.rememberPosition(lat, lon)
        const weather = useWeatherStore()
        // refetch only when the dashboard is still on the saved place and it moved
        const onSaved = (weather.pendingQuery ?? weather.lastQuery) === before
        if (onSaved && placeQuery(this.saved) !== before) {
          await weather.getWeatherByCoords(this.saved.lat, this.saved.lon)
        }
      } catch (error) {
        console.error('Silent location refresh failed:', error)
      }
    }
  }
})
