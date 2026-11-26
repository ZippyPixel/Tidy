<template>
  <div
    class="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 md:mb-6 md:gap-x-4"
    :aria-busy="showSkeleton ? 'true' : undefined"
  >
    <!-- the Share pill sits right of the place name; hidden while the skeleton shows -->
    <div class="min-w-0">
      <p class="mb-1 text-[13px] font-medium leading-4 text-muted-foreground">
        {{ $t('weather.currentLocation') }}
      </p>
      <!-- skeleton: the name and date bars, each on the loaded text's line height -->
      <div v-if="showSkeleton" data-skeleton class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Skeleton class="my-[4.5px] h-[22px] w-[220px] max-w-full md:my-[5px] md:w-[290px]" />
        <Skeleton class="my-[5px] h-3 w-[104px]" />
      </div>
      <div v-else class="flex flex-wrap items-baseline gap-x-3 gap-y-1" :class="fadeClass">
        <h1
          class="min-w-0 text-[clamp(1.25rem,1rem+1vw,1.625rem)] font-semibold leading-[1.2] tracking-[-0.01em]"
        >
          {{ location || '—' }}
        </h1>
        <!-- the place is an IP guess: a quiet note, Settings → Precise location fixes it -->
        <span
          v-if="approximate"
          data-approximate
          class="text-[13px] font-medium leading-4 text-muted-foreground"
          :title="$t('header.preciseLocationOff')"
        >{{ $t('weather.approximate') }}</span>
        <span class="text-[15px] text-muted-foreground">{{ day }}</span>
      </div>
    </div>
    <ShareButton v-if="!showSkeleton && location" :class="fadeClass" origin="dashboard" />
  </div>
</template>

<script>
import { mapState } from 'pinia'
import useWeatherStore from '@/stores/weather'
import useLocationStore from '@/stores/location'
import { Skeleton } from '@/components/ui/skeleton'
import ShareButton from '@/components/share/ShareButton.vue'
import { useWeatherSkeleton } from '@/composables/useSkeletonGate'

export default {
  name: 'LocationHeading',
  components: { Skeleton, ShareButton },
  setup() {
    return useWeatherSkeleton()
  },
  computed: {
    ...mapState(useWeatherStore, ['location', 'day']),
    ...mapState(useLocationStore, ['approximate'])
  }
}
</script>
