<template>
  <div class="min-h-screen bg-background text-foreground">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>

<script>
import useWeatherStore from '@/stores/weather'
import useLocationStore from '@/stores/location'
import { parseShareLink } from '@/utils/share/shareLink'

export default {
  name: 'App',
  // Theme, locale and the start place (plugins/preferences.js, plugins/startPlace.js)
  // are resolved before render, so nothing here prompts for location: navigator.geolocation
  // is only ever called from a click or tap, or silently once permission is granted.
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
    await location.checkPermission()
  }
}
</script>
