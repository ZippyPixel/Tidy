<template>
  <LocationCoachMark v-if="isMd" />
  <LocationGuideSheet v-else />
</template>

<script>
import { useMediaQuery } from '@vueuse/core'
import LocationCoachMark from '@/components/location/LocationCoachMark.vue'
import LocationGuideSheet from '@/components/location/LocationGuideSheet.vue'

// How to unblock location: a coach mark from md, a bottom sheet below it (the same width
// rule as Settings). Mounted once in app.vue; opened by stores/location.
export default {
  name: 'LocationGuide',
  components: { LocationCoachMark, LocationGuideSheet },
  setup() {
    // choosing a surface is the one allowed use of a width query (CLAUDE.md, Layout)
    return { isMd: useMediaQuery('(min-width: 768px)') }
  }
}
</script>
