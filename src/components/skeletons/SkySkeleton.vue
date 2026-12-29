<template>
  <!-- under the hero while astronomy-engine loads: the sky path's shape, down to its horizon.
       The hero draws its own placeholders (sky/SkyHero `busy`) -->
  <div data-loading aria-hidden="true">
    <div class="dark bg-night text-foreground">
      <div class="page-gutter mx-auto w-full max-w-7xl pb-6 pt-[clamp(3rem,7vw,6rem)]">
        <Skeleton class="h-9 w-[260px] md:h-12 md:w-[380px]" />
        <Skeleton class="mt-4 h-3 w-full max-w-[340px]" />
      </div>
      <div class="h-[clamp(14rem,41.3vh,25.33rem)]" />
    </div>
    <div data-ground class="border-t border-horizon">
      <div class="page-gutter mx-auto grid w-full max-w-7xl gap-6 pt-16 sm:grid-cols-2 md:pt-24">
        <div v-for="i in 2" :key="i" class="flex flex-col gap-3">
          <Skeleton class="h-3.5 w-40" />
          <Skeleton class="h-8 w-64 max-w-full" />
          <Skeleton class="h-3.5 w-56 max-w-full" />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { Skeleton } from '@/components/ui/skeleton'

export default {
  name: 'SkySkeleton',
  components: { Skeleton }
}
</script>
