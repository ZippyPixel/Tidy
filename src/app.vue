<template>
  <div class="min-h-screen bg-background text-foreground">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <!-- how to unblock location (overlays: they never move the page) -->
    <ClientOnly>
      <LocationGuide />
      <LocationToast />
    </ClientOnly>
  </div>
</template>

<script>
import LocationGuide from '@/components/location/LocationGuide.vue'
import LocationToast from '@/components/location/LocationToast.vue'
import useWeatherStore from '@/stores/weather'
import useLocationStore from '@/stores/location'
import { parseShareLink } from '@/utils/share/shareLink'
import { useGeoPermission } from '@/composables/useGeoPermission'

export default {
  name: 'App',
  components: { LocationGuide, LocationToast },
  // Theme, locale and the start place (plugins/preferences.js, plugins/startPlace.js)
  // are resolved before render, so nothing here prompts for location: navigator.geolocation
  // is only ever called from a click or tap, or silently once permission is granted.
  setup() {
    // follows the browser's location permission (and checks precise location on mount)
    useGeoPermission()
  },
  async mounted() {
    const weather = useWeatherStore()
    const location = useLocationStore()
    // the server fetch failed (or there was no SSR): go to the start place, no prompt;
    // a share link loads its own place (pages/index.vue)
    if (!weather.hasWeather && !weather.isLoading && !parseShareLink(this.$route?.query || {})?.place) {
      try {
        await location.goToStart()
      } catch (error) {
        console.error('Start place failed to load:', error)
      }
    }
  }
}
</script>
