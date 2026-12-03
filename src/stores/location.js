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

// store → the one Permissions API read for it (watchPermission), so it is read once
const watching = new WeakMap()

// Every position request: give up after 10 s (the button and the toggle always come
// back), and reuse a position from the last minute instead of waiting for a new fix.
export const GEO_OPTIONS = Object.freeze({ timeout: 10000, maximumAge: 60000 })

// GeolocationPositionError codes → what to tell the user. Code 1 is also what a page on
// plain http gets, since browsers allow geolocation only on https and localhost.
export function geoErrorKey(error) {
  if (error?.message === 'errors.geolocationUnsupported') return 'errors.geolocationUnsupported'
  if (error?.code === 1) return 'errors.locationBlocked'
  if (error?.code === 2) return 'errors.locationUnavailable'
  if (error?.code === 3) return 'errors.locationTimeout'
  return 'errors.locationFailed'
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
      (error) => reject(error),
      GEO_OPTIONS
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
    error: null, // an i18n key, shown under the Settings row
    notice: null, // an i18n key for a non-error hint under the row (unblocked: try again)
    // the browser's geolocation permission ('granted' | 'prompt' | 'denied'), or null
    // when unknown (no Permissions API, or not read yet). Reading it never prompts.
    permission: null,
    // the toggle was tapped while location was blocked: finish turning it on as soon as
    // the browser reports it allowed (a browser never shows its prompt again by itself)
    waitingForAllow: false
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

    /**
     * Settings toggle ON: the click is the gesture that may prompt. When location is
     * blocked the browser will not ask again (only the user can unblock it, in the
     * browser's site settings), so say how, and finish once it is allowed (watchPermission).
     */
    async enablePrecise() {
      if (this.busy) return false
      this.error = null
      this.notice = null
      if (this.permission === 'denied') {
        this.waitingForAllow = true
        this.error = 'errors.locationBlocked'
        return false
      }
      this.busy = true
      this.precise = true
      try {
        const { lat, lon } = await currentPosition()
        this.waitingForAllow = false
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
        this.error = geoErrorKey(error)
        // just said no at the prompt: if they allow it later in site settings, turn on
        this.waitingForAllow = error?.code === 1
        return false
      } finally {
        this.busy = false
      }
    },

    /**
     * Read the browser's geolocation permission once (never prompts) and follow its
     * changes, so unblocking it in the browser's site settings takes effect without a
     * reload. Resolves the state, or null without a Permissions API.
     */
    watchPermission() {
      if (!watching.has(this)) {
        watching.set(
          this,
          (async () => {
            if (typeof navigator === 'undefined' || !navigator.permissions?.query) return null
            try {
              const status = await navigator.permissions.query({ name: 'geolocation' })
              this.permission = status.state
              status.onchange = () => this.onPermissionChange(status.state)
            } catch {
              this.permission = null
            }
          })()
        )
      }
      return watching.get(this).then(() => this.permission)
    },

    async onPermissionChange(state) {
      const was = this.permission
      this.permission = state
      if (state === 'denied') {
        // blocked during the visit: the same as finding it blocked on load
        if (this.precise) await this.disablePrecise()
        return
      }
      if (was !== 'denied') return
      if (this.error === 'errors.locationBlocked') this.error = null
      if (!this.waitingForAllow) return
      if (state === 'granted') {
        // allowed in site settings after tapping the toggle: finish, with no prompt
        this.waitingForAllow = false
        await this.enablePrecise()
      } else {
        // reset to "ask": the next tap shows the browser's prompt again
        this.notice = 'header.preciseLocationAskAgain'
      }
    },

    /** Settings toggle OFF (or permission revoked): forget the position, go back */
    async disablePrecise() {
      this.precise = false
      this.saved = null
      this.error = null
      this.notice = null
      this.waitingForAllow = false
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
      const state = await this.watchPermission()
      if (!this.precise) return
      // no Permissions API (null): keep the saved place, do not prompt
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
