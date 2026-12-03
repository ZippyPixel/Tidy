import { defineStore } from 'pinia'
import useWeatherStore from '@/stores/weather'
import { writePreferenceCookie } from '@/utils/preferences'
import { errorKind, onPermissionChange } from '@/utils/geoPermission'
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

// Every position request: give up after 10 s (the button and the toggle always come
// back), and reuse a position from the last minute instead of waiting for a new fix.
export const GEO_OPTIONS = Object.freeze({ timeout: 10000, maximumAge: 60000 })

/** the success view stays this long, then the guidance closes (SPEC §3) */
export const SUCCESS_MS = 1800
/** "I've allowed it" shows "Checking…" for at least this long (SPEC §4: ≤ 800ms) */
export const CHECKING_MS = 400

// One browser position, asked for only from a click or tap (or once the Permissions API
// says it is already granted). Resolves { lat, lon }.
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

/** the browser's geolocation permission, read without prompting; null when unknown */
export async function queryPermission() {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) return null
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state
  } catch {
    return null
  }
}

// wasDenied / wantsPrecise last for the tab's session: Chrome asks for a reload after a
// permission change, and the intent must survive it.
const SESSION_KEY = 'tidy-geo'

function readSession() {
  try {
    const v = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}')
    return { wasDenied: v.wasDenied === true, wantsPrecise: v.wantsPrecise === true }
  } catch {
    return { wasDenied: false, wantsPrecise: false }
  }
}

function writeSession(value) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(value))
  } catch {
    // private mode or blocked storage: the intent lasts for this page only
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let toastId = 0

// Where this visit started, the Precise location setting, and the blocked-location
// guidance (design/location-permission). Seeded before render by plugins/preferences.js
// and plugins/startPlace.js; composables/useGeoPermission keeps `permission` current.
export default defineStore('location', {
  state: () => ({
    precise: false, // Settings → Precise location (cookie tidy-precise)
    saved: null, // { lat, lon } of the last precise position, 2 decimals (cookie tidy-coords)
    // the IP position or Dhaka, { lat, lon, source: 'ip' | 'default' }: where the
    // dashboard goes without a precise position. Coordinates only, never the IP.
    fallback: { ...DEFAULT_PLACE, source: 'default' },
    source: 'default', // what the first forecast was for: share | precise | ip | default
    busy: false, // a position request for precise location is in flight
    // the browser's geolocation permission ('granted' | 'prompt' | 'denied'), or null
    // when unknown. Reading it never prompts.
    permission: null,
    wasDenied: false, // it was blocked earlier this session (the "Tap to turn it on" hint)
    // tapped while blocked: turn on as soon as it is allowed, even after the guidance closed
    wantsPrecise: false,
    // the guidance (coach mark on desktop, sheet on phone). phase: waiting | checking |
    // still (re-checked, still blocked) | success. source: settings | header | tides
    guide: { open: false, phase: 'waiting', source: null },
    // one toast at a time: { id, key, icon, action } (action: howToAllow | tryAgain | null)
    toast: null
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

    /** the session's wasDenied / wantsPrecise (client only, before the first read) */
    hydrateSession() {
      Object.assign(this, readSession())
    },

    setSession(patch) {
      Object.assign(this, patch)
      writeSession({ wasDenied: this.wasDenied, wantsPrecise: this.wantsPrecise })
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
     * The header ⌖ failed (SPEC §7). Blocked or no geolocation: stay on the approximate
     * place, and when blocked say so with "How to allow". No fix / timeout: a toast with
     * "Try again", and the caller rethrows. Resolves whether it was handled here.
     */
    async locateFailed(error) {
      const kind = errorKind(error)
      if (kind === 'denied' || kind === 'unsupported') {
        if (kind === 'denied') {
          this.permission = 'denied'
          this.setSession({ wasDenied: true })
        }
        await this.useFallback()
        if (kind === 'denied') {
          this.showToast({
            key: 'location.toast.approx',
            icon: 'location-off',
            action: 'howToAllow',
            source: 'header'
          })
        }
        return true
      }
      this.showToast({
        key: kind === 'timeout' ? 'location.toast.timeout' : 'location.toast.unavailable',
        icon: kind === 'timeout' ? 'clock' : 'location-off',
        action: 'tryAgain',
        source: 'header'
      })
      return false
    },

    /** a toast's action: "How to allow" opens the guidance, "Try again" re-runs the locate */
    async runToastAction(toast) {
      if (!toast) return
      this.dismissToast(toast.id)
      if (toast.action === 'howToAllow') {
        this.openGuide(toast.source || 'header')
      } else if (toast.action === 'tryAgain') {
        if (toast.source === 'header') {
          try {
            await useWeatherStore().detectUserLocation()
          } catch (error) {
            console.error('Location detection failed:', error)
          }
        } else {
          await this.enablePrecise({ source: toast.source || 'settings' })
        }
      }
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
     * Turn precise on from a tap (Settings, Tides). When location is blocked the browser
     * will never ask again, so open the guidance and remember the intent instead.
     */
    async requestPrecise(source = 'settings') {
      if (this.busy) return false
      if (this.permission === 'denied') {
        this.setSession({ wantsPrecise: true })
        this.openGuide(source)
        return false
      }
      return this.enablePrecise({ source })
    },

    /**
     * Ask for the position and turn precise on. The tap (or a granted permission) is what
     * allows it to prompt. Errors: blocked → the row says so; no fix / timeout → a toast.
     */
    async enablePrecise({ source = 'settings' } = {}) {
      if (this.busy) return false
      this.busy = true
      this.precise = true
      try {
        const { lat, lon } = await currentPosition()
        this.setSession({ wantsPrecise: false, wasDenied: false })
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
        const kind = errorKind(error)
        if (kind === 'denied') {
          // said no at the prompt, or a browser without the Permissions API: blocked
          this.permission = 'denied'
          this.setSession({ wasDenied: true })
        } else if (kind === 'timeout') {
          this.showToast({
            key: 'location.toast.timeout',
            icon: 'clock',
            action: 'tryAgain',
            source
          })
        } else {
          this.showToast({
            key: 'location.toast.unavailable',
            icon: 'location-off',
            action: 'tryAgain',
            source
          })
        }
        return false
      } finally {
        this.busy = false
      }
    },

    /** Settings toggle OFF (or permission revoked): forget the position, go back */
    async disablePrecise() {
      this.precise = false
      this.saved = null
      this.setSession({ wantsPrecise: false })
      writePreferenceCookie(PRECISE_COOKIE_KEY, formatPreciseCookie(false))
      deleteCookie(COORDS_COOKIE_KEY)
      try {
        await this.goToStart()
      } catch (error) {
        console.error('Fallback place failed to load:', error)
      }
    },

    async setPrecise(on) {
      if (on) return this.requestPrecise('settings')
      await this.disablePrecise()
      return true
    },

    openGuide(source = 'settings') {
      this.guide = { open: true, phase: 'waiting', source }
    },

    closeGuide() {
      clearTimeout(this._successTimer)
      this.guide = { open: false, phase: 'waiting', source: this.guide.source }
    },

    /**
     * The permission changed (or was read for the first time this visit). Decides with
     * utils/geoPermission onPermissionChange and acts on it.
     */
    async applyPermission(next) {
      const prev = this.permission
      this.permission = next
      if (next === 'denied') this.setSession({ wasDenied: true })
      if (next === 'granted' && this.wasDenied) this.setSession({ wasDenied: false })
      const guideOpen = this.guide.open && this.guide.phase !== 'success'
      const action = onPermissionChange(prev, next, {
        guideOpen,
        wantsPrecise: this.wantsPrecise,
        precise: this.precise
      })
      if (action === 'turnOff') await this.disablePrecise()
      else if (action === 'success') await this.finishFromGuide()
      else if (action === 'turnOn') {
        if (await this.enablePrecise()) this.showToast({ key: 'location.toast.on', icon: 'check' })
      } else if (action === 'promptNow') {
        // picked "Ask" in the browser: close the guidance and let the browser ask now
        this.closeGuide()
        await this.enablePrecise({ source: this.guide.source })
      }
      return action
    },

    /** allowed while the guidance is open: success view, turn on, close after SUCCESS_MS */
    async finishFromGuide() {
      this.guide = { ...this.guide, phase: 'success' }
      const on = await this.enablePrecise({ source: this.guide.source })
      if (!on) {
        this.closeGuide()
        return
      }
      clearTimeout(this._successTimer)
      this._successTimer = setTimeout(() => this.closeGuide(), SUCCESS_MS)
    },

    /** re-read the permission (focus, visibility, the 2 s poll) and act on a change */
    async recheck() {
      const state = await queryPermission()
      if (state !== null && state !== this.permission) await this.applyPermission(state)
      return state
    },

    /** the phone sheet's "I've allowed it" */
    async confirmAllowed() {
      if (this.guide.phase === 'checking') return
      this.guide = { ...this.guide, phase: 'checking' }
      const [state] = await Promise.all([queryPermission(), wait(CHECKING_MS)])
      if (!this.guide.open) return
      if (state === null) {
        // no Permissions API: just try; it either works or is still blocked
        this.guide = { ...this.guide, phase: 'success' }
        if (await this.enablePrecise({ source: this.guide.source })) {
          this._successTimer = setTimeout(() => this.closeGuide(), SUCCESS_MS)
        } else {
          this.guide = { ...this.guide, phase: 'still' }
        }
        return
      }
      if (state !== this.permission) await this.applyPermission(state)
      if (this.guide.open && this.guide.phase === 'checking') {
        this.guide = { ...this.guide, phase: 'still' }
      }
    },

    showToast({ key, icon = null, action = null, source = null }) {
      this.toast = { id: ++toastId, key, icon, action, source }
    },

    dismissToast(id) {
      if (!id || this.toast?.id === id) this.toast = null
    },

    /**
     * After mount, with the first permission read (composables/useGeoPermission). Never
     * prompts: 'denied' with precise on turns it off; 'granted' with precise on refreshes
     * the position silently; granted while still wanted (a reload) turns it on.
     */
    async checkPermission(state) {
      const next = state === undefined ? await queryPermission() : state
      const wasPrecise = this.precise
      if (next !== null) await this.applyPermission(next)
      if (!wasPrecise || !this.precise || next !== 'granted') return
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
