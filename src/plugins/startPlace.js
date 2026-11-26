import useWeatherStore from '@/stores/weather'
import useLocationStore from '@/stores/location'
import { parseShareLink } from '@/utils/share/shareLink'
import {
  COORDS_COOKIE_KEY,
  IP_LAT_HEADER,
  IP_LON_HEADER,
  PRECISE_COOKIE_KEY,
  fallbackPlace,
  parseCoordsCookie,
  parseIpCoords,
  parsePreciseCookie,
  resolveStartPlace
} from '@/utils/startPlace'

// Resolves where the visit starts (utils/startPlace) and fetches its forecast on the
// server, so the first paint already shows the place and temperature. Pinia carries the
// result to the client, which does not fetch again. Runs after plugins/preferences.js
// (alphabetical), so the forecast comes back in the visitor's language.
//
// Privacy: only the two coordinate headers are read, in memory, for this request. The
// IP and Vercel's city/region headers are never read, stored, logged or forwarded.
export default defineNuxtPlugin(async (nuxtApp) => {
  const location = useLocationStore(nuxtApp.$pinia)
  const precise = parsePreciseCookie(useCookie(PRECISE_COOKIE_KEY).value)
  const saved = parseCoordsCookie(useCookie(COORDS_COOKIE_KEY).value)

  if (import.meta.client) {
    // the server already seeded the store; a client-only render (or a failed SSR
    // fetch) is handled by app.vue, which goes to the start place without prompting
    return
  }

  const ip = parseIpCoords(useRequestHeaders([IP_LAT_HEADER, IP_LON_HEADER]))
  const query = Object.fromEntries(useRequestURL().searchParams)
  const share = parseShareLink(query)?.place || null
  const start = resolveStartPlace({ share, precise, saved, ip })

  location.setInitial({
    precise: precise && !!saved,
    saved: precise ? saved : null,
    fallback: fallbackPlace(ip),
    source: start.source
  })

  try {
    await useWeatherStore(nuxtApp.$pinia).getWeatherByCoords(start.lat, start.lon)
  } catch (error) {
    // the status only: the query holds the visitor's coordinates
    console.error('[startPlace] forecast failed', error?.statusCode ?? null)
  }
})
