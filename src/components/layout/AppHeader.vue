<template>
  <header
    class="top-0 z-30 border-b pt-[env(safe-area-inset-top)]"
    :class="headerClass"
    :data-stage="overlay ? stage : undefined"
  >
    <!-- V3 header. Phone: wordmark + search / locate / settings icon buttons (56px bar).
         md+: wordmark · search pill + locate · settings on a 68px grid, search column
         capped at 600px from xl. Sticky, except on short (landscape phone) screens. -->
    <div
      class="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(4px,env(safe-area-inset-right))] md:grid md:h-[68px] md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-6 md:page-gutter xl:grid-cols-[1fr_minmax(0,600px)_1fr]"
    >
      <NuxtLink
        to="/"
        class="whitespace-nowrap rounded-sm text-xl font-semibold tracking-[0.45em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-2xl md:tracking-[0.5em]"
        :aria-label="$t('header.home')"
      >
        TIDY
      </NuxtLink>

      <!-- md+: inline search and locate -->
      <div class="hidden min-w-0 items-center gap-2 md:flex">
        <CitySearch class="flex-1" />
        <button
          type="button"
          :class="iconButton"
          :disabled="locating"
          :title="$t('header.getCurrentLocation')"
          :aria-label="$t('header.getCurrentLocation')"
          data-locate-button
          @click="handleLocationClick"
        >
          <AppIcon name="locate-fixed" :size="22" :stroke-width="1.75" />
        </button>
      </div>

      <div class="flex items-center md:justify-self-end">
        <button
          type="button"
          :class="[iconButton, 'md:hidden']"
          :aria-label="$t('header.searchCity')"
          aria-haspopup="dialog"
          :aria-expanded="String(searchOpen)"
          @click="searchOpen = true"
        >
          <AppIcon name="search" :size="21" :stroke-width="1.8" />
        </button>
        <button
          type="button"
          :class="[iconButton, 'md:hidden']"
          :disabled="locating"
          :title="$t('header.getCurrentLocation')"
          :aria-label="$t('header.getCurrentLocation')"
          data-locate-button
          @click="handleLocationClick"
        >
          <AppIcon name="locate-fixed" :size="21" :stroke-width="1.75" />
        </button>
        <SettingsMenu />
      </div>
    </div>

    <!-- phone: full-screen search -->
    <DialogRoot :open="searchOpen" @update:open="searchOpen = $event">
      <DialogPortal>
        <DialogContent
          class="fixed inset-0 z-50 flex flex-col bg-background text-foreground outline-none"
          @open-auto-focus.prevent="$refs.screenSearch?.focus()"
        >
          <DialogTitle class="sr-only">{{ $t('header.searchCity') }}</DialogTitle>
          <DialogDescription class="sr-only">{{
            $t('header.searchPlaceholder')
          }}</DialogDescription>
          <CitySearch ref="screenSearch" variant="screen" @close="searchOpen = false" />
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </header>
</template>

<script>
import { mapState, mapActions } from 'pinia'
import { DialogContent, DialogDescription, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import useWeatherStore from '@/stores/weather'
import AppIcon from '@/components/common/AppIcon.vue'
import CitySearch from '@/components/layout/CitySearch.vue'
import SettingsMenu from '@/components/layout/SettingsMenu.vue'
import { followLocation } from '@/utils/navigation'

export default {
  name: 'AppHeader',
  components: {
    AppIcon,
    CitySearch,
    SettingsMenu,
    DialogContent,
    DialogDescription,
    DialogPortal,
    DialogRoot,
    DialogTitle
  },
  props: {
    /** floats over a dark scene at the top of the page (layouts/immersive): clear at the very
        top, frosted while the scene is behind it, the normal header from [data-ground] on */
    overlay: { type: Boolean, default: false }
  },
  data() {
    return {
      searchOpen: false,
      stage: 'clear',
      // 44px icon buttons (design tap-target rule)
      iconButton:
        'flex size-11 flex-none items-center justify-center rounded-full hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50'
    }
  },
  computed: {
    // the header is real from the first frame; only locate waits, and only on its own
    // request (a refresh or a city search leaves it alone)
    ...mapState(useWeatherStore, ['locating']),
    headerClass() {
      if (!this.overlay) return 'sticky bg-background [@media(max-height:500px)]:static'
      // Over the page without taking room in it. On a short screen it scrolls away: still sticky,
      // but out of sight. When a phone is turned, Chrome keeps the place of what is at the top of
      // the screen, and a header that went back to the top would take the page with it
      return [
        'sticky -mb-[calc(3.5rem+1px+env(safe-area-inset-top))] text-foreground transition-[background-color,border-color] duration-200 ease-standard motion-reduce:transition-none md:-mb-[calc(4.25rem+1px+env(safe-area-inset-top))] [@media(max-height:500px)]:-top-24',
        {
          clear: 'dark border-transparent bg-transparent [--muted:217_22%_15%]',
          night: 'dark border-foreground/[0.08] bg-night/75 backdrop-blur-xl [--muted:217_22%_15%]',
          ground: 'bg-background'
        }[this.stage]
      ]
    }
  },
  mounted() {
    if (!this.overlay) return
    this.onScroll()
    window.addEventListener('scroll', this.onScroll, { passive: true })
  },
  beforeUnmount() {
    window.removeEventListener('scroll', this.onScroll)
  },
  methods: {
    ...mapActions(useWeatherStore, ['detectUserLocation']),
    onScroll() {
      const ground = document.querySelector('[data-ground]')?.getBoundingClientRect().top
      if (ground != null && ground <= this.$el.offsetHeight) this.stage = 'ground'
      else this.stage = window.scrollY < 8 ? 'clear' : 'night'
    },
    // without permission this shows the approximate place and resolves; why, and what
    // to do, is a toast (stores/location locateFailed, location/LocationToast)
    async handleLocationClick() {
      try {
        await this.detectUserLocation()
        followLocation(this.$router)
      } catch (error) {
        console.error('Location detection failed:', error)
      }
    }
  }
}
</script>
