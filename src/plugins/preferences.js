import { computed } from 'vue'
import { createI18nInstance, setActiveI18n, resolveLocale, LOCALE_COOKIE_KEY } from '@/i18n'
import {
  parsePrayerCookie,
  parseWearCookie,
  PRAYER_COOKIE_KEY,
  THEME_COOKIE_KEY,
  WEAR_COOKIE_KEY,
  themeColorMeta
} from '@/utils/preferences'
import { METHODS } from '@/constants/sky'
import usePrayerStore from '@/stores/prayer'
import useWearStore from '@/stores/wear'
import useThemeStore from '@/stores/theme'
import useLocaleStore from '@/stores/locale'
import useLocationStore from '@/stores/location'
import useUnitStore from '@/stores/unit'
import { UNITS_COOKIE_KEY, initialUnits, parseUnitsCookie } from '@/utils/units'
import {
  COORDS_COOKIE_KEY,
  PRECISE_COOKIE_KEY,
  parseCoordsCookie,
  parsePreciseCookie
} from '@/utils/startPlace'

// Runs on both server and client before the app renders, so the very first paint
// already has the right language and theme. Replaces the localStorage reads that
// used to happen in app.vue's mounted() hook.
export default defineNuxtPlugin((nuxtApp) => {
  const themeCookie = useCookie(THEME_COOKIE_KEY)
  const localeCookie = useCookie(LOCALE_COOKIE_KEY)

  // a fresh vue-i18n instance per request keeps SSR from sharing locale state
  const locale = resolveLocale(localeCookie.value)
  const i18n = createI18nInstance(locale)
  setActiveI18n(i18n)
  nuxtApp.vueApp.use(i18n)

  // pass $pinia explicitly: plugin order relative to @pinia/nuxt is not guaranteed
  const localeStore = useLocaleStore(nuxtApp.$pinia)
  const themeStore = useThemeStore(nuxtApp.$pinia)

  localeStore.setInitialLocale(locale)
  usePrayerStore(nuxtApp.$pinia).setInitial(
    parsePrayerCookie(
      useCookie(PRAYER_COOKIE_KEY).value,
      METHODS.map((m) => m.key)
    )
  )
  useWearStore(nuxtApp.$pinia).setInitial(parseWearCookie(useCookie(WEAR_COOKIE_KEY).value))

  seedUnits(useUnitStore(nuxtApp.$pinia))

  // Precise location: on only with a saved position to start from (plugins/startPlace.js)
  const saved = parseCoordsCookie(useCookie(COORDS_COOKIE_KEY).value)
  const precise = parsePreciseCookie(useCookie(PRECISE_COOKIE_KEY).value) && !!saved
  useLocationStore(nuxtApp.$pinia).setInitial({ precise, saved: precise ? saved : null })

  const themeKnown = themeCookie.value === 'dark' || themeCookie.value === 'light'
  if (themeKnown) {
    themeStore.setInitialTheme(themeCookie.value === 'dark')
  } else if (import.meta.client) {
    // no stored preference: fall back to the OS setting, matching the inline
    // no-flash script in nuxt.config.js
    themeStore.setInitialTheme(window.matchMedia('(prefers-color-scheme: dark)').matches)
  }

  // drives <html class="dark"> and <html lang>, on the server and reactively after;
  // theme-color colours the browser's toolbar to match the header (utils/preferences)
  useHead({
    htmlAttrs: {
      lang: computed(() => localeStore.locale),
      class: computed(() => (themeStore.isDark ? 'dark' : ''))
    },
    meta: computed(() =>
      themeColorMeta(themeKnown || import.meta.client ? themeStore.isDark : null)
    )
  })
})

// Vercel's country of the request's network: read on the first visit only (SPEC §3)
const COUNTRY_HEADER = 'x-vercel-ip-country'
const ONE_YEAR = 60 * 60 * 24 * 365

// Settings › Units. A saved choice wins. With none, the server picks a group from the
// network's country once and saves it in the same response, so later visits, a VPN or a
// trip never change units. Privacy: the header is read in memory for this request only,
// never stored beyond the group's cookie, logged or forwarded. No Accept-Language
// fallback: en-US is the default on many devices that think in °C.
function seedUnits(store) {
  const cookie = useCookie(UNITS_COOKIE_KEY, { maxAge: ONE_YEAR, sameSite: 'lax' })
  if (import.meta.client) {
    // the server's pick arrives in Pinia's payload; only a saved choice replaces it
    const saved = parseUnitsCookie(cookie.value)
    if (saved) store.setInitial(saved)
    return
  }
  const { state, write } = initialUnits(cookie.value, () => {
    const country = useRequestHeaders([COUNTRY_HEADER])[COUNTRY_HEADER]
    // local dev has no Vercel headers; TIDY_DEV_COUNTRY=CA npm run dev tries a country
    return country || (import.meta.dev ? process.env.TIDY_DEV_COUNTRY : undefined)
  })
  store.setInitial(state)
  if (write) cookie.value = write
}
