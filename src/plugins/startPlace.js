import useWeatherStore from '@/stores/weather'
import useLocationStore from '@/stores/location'
import { parseShareLink } from '@/utils/share/shareLink'
import { IP_LAT_HEADER, IP_LON_HEADER, fallbackPlace, parseIpCoords, resolveStartPlace } from '@/utils/startPlace'

// Resolves where the visit starts (utils/startPlace) and fetches its forecast on the
// server, so the first paint already shows the place and temperature. Pinia carries the
// result to the client, which does not fetch again. Runs after plugins/preferences.js
// (alphabetical), which seeds the language and the Precise location cookies.
//
// Privacy: only the two coordinate headers are read, in memory, for this request. The
// IP and Vercel's city/region headers are never read, stored, logged or forwarded.
export default defineNuxtPlugin(async (nuxtApp) => {
  if (import.meta.client) {
    // the server already seeded the store; a client-only render (or a failed SSR
    // fetch) is handled by app.vue, which goes to the start place without prompting
    return
  }

  const location = useLocationStore(nuxtApp.$pinia)
  const { precise, saved } = location
  const ip = parseIpCoords(useRequestHeaders([IP_LAT_HEADER, IP_LON_HEADER]))
  const query = Object.fromEntries(useRequestURL().searchParams)
  const share = parseShareLink(query)?.place || null
  const start = resolveStartPlace({ share, precise, saved, ip })

  location.setInitial({ precise, saved, fallback: fallbackPlace(ip), source: start.source })

  try {
    await useWeatherStore(nuxtApp.$pinia).getWeatherByCoords(start.lat, start.lon)
  } catch (error) {
    // the status only: the query holds the visitor's coordinates
    console.error('[startPlace] forecast failed', error?.statusCode ?? null)
  }
})
