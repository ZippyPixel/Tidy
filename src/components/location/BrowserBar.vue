<template>
  <div
    aria-hidden="true"
    data-browser-bar
    :data-browser="browser"
    class="relative overflow-hidden rounded-[var(--radius)] border bg-surface-raised p-3 text-foreground"
  >
    <!-- A small drawing of the browser's own UI with the control to use highlighted
         (design/location-permission SPEC §3, §4). Decorative: the steps say it in words.
         "Location", "Allow" and "Safari" stay in English, like the browser's own labels. -->
    <!-- Safari on Mac: no site button by the address, so the menu bar -->
    <template v-if="browser === 'safari-mac'">
      <div class="flex gap-3 text-xs text-muted-foreground">
        <span class="w-2" />
        <span :class="hotWord">Safari</span>
        <span>File</span>
        <span>Edit</span>
        <span>View</span>
      </div>
      <div :class="panel" class="ml-6">
        <span class="flex items-center gap-1.5"><AppIcon name="map-pin" :size="14" />Location</span>
        <span :class="select">Allow ▾</span>
      </div>
    </template>

    <!-- Safari on iPhone: aA in the address bar, toolbar below -->
    <template v-else-if="browser === 'safari-ios'">
      <div :class="bar">
        <span :class="hot" class="h-6 w-[30px] rounded-[7px] text-xs font-bold">aA</span>
        <span class="flex-1 text-center">{{ host }}</span>
        <AppIcon name="rotate-cw" :size="14" class="mr-1.5" />
      </div>
      <div class="mt-2 flex justify-around text-muted-foreground">
        <AppIcon name="chevron-left" :size="16" />
        <AppIcon name="chevron-right" :size="16" />
        <AppIcon name="share" :size="16" />
        <AppIcon name="book-open" :size="16" />
        <AppIcon name="copy" :size="16" />
      </div>
    </template>

    <!-- Chrome on Android: the site icon, and ⋮ as the second way in -->
    <template v-else-if="browser === 'chrome-android'">
      <div :class="bar">
        <span :class="[hot, hotRound]"
          ><AppIcon name="sliders-horizontal" :size="14" :stroke-width="2"
        /></span>
        <span class="flex-1">{{ host }}</span>
        <span :class="softHot"
          ><AppIcon name="ellipsis-vertical" :size="14" :stroke-width="2"
        /></span>
      </div>
      <div :class="panel">
        <span class="flex items-center gap-1.5"><AppIcon name="map-pin" :size="14" />Location</span>
        <span :class="select">Allow</span>
      </div>
    </template>

    <!-- desktop Chrome / Edge / Firefox: the site-info button left of the address -->
    <template v-else-if="DESKTOP.includes(browser)">
      <div :class="bar">
        <span :class="[hot, hotRound]">
          <AppIcon
            :name="browser === 'chrome' ? 'sliders-horizontal' : 'lock'"
            :size="14"
            :stroke-width="2"
          />
        </span>
        <span>{{ host }}</span>
      </div>
      <div :class="panel">
        <span class="flex items-center gap-1.5"><AppIcon name="map-pin" :size="14" />Location</span>
        <span
          v-if="browser === 'chrome'"
          class="relative h-[18px] w-[30px] flex-none rounded-full bg-primary after:absolute after:left-[15px] after:top-[3px] after:size-3 after:rounded-full after:bg-primary-foreground"
        />
        <span v-else-if="browser === 'edge'" :class="select">Allow ▾</span>
        <span v-else :class="select" class="border-0">Blocked ✕</span>
      </div>
    </template>

    <!-- anything else: the browser menu -->
    <template v-else>
      <div :class="bar">
        <span class="w-1.5" />
        <span class="flex-1">{{ host }}</span>
        <span :class="[hot, hotRound]"
          ><AppIcon name="ellipsis-vertical" :size="14" :stroke-width="2"
        /></span>
      </div>
      <div :class="panel" class="ml-auto mr-0">
        <span class="flex items-center gap-1.5"><AppIcon name="map-pin" :size="14" />Location</span>
        <span :class="select">Allow</span>
      </div>
    </template>
  </div>
</template>

<script>
import AppIcon from '@/components/common/AppIcon.vue'

const DESKTOP = ['chrome', 'edge', 'firefox']

export default {
  name: 'BrowserBar',
  components: { AppIcon },
  props: {
    // a utils/geoPermission detectBrowser() result
    browser: { type: String, default: 'other' },
    // the phone sheet draws a slightly taller bar
    phone: { type: Boolean, default: false }
  },
  data() {
    return { DESKTOP }
  },
  computed: {
    host() {
      return (typeof window !== 'undefined' && window.location?.hostname) || 'tidy.app'
    },
    bar() {
      return [
        'flex items-center gap-1.5 rounded-full border bg-card px-1 text-[12.5px] text-muted-foreground',
        this.phone ? 'h-[34px]' : 'h-[30px]'
      ]
    },
    hot() {
      return 'grid flex-none place-items-center bg-accent text-accent-foreground shadow-[0_0_0_2px_hsl(var(--primary))]'
    },
    hotRound() {
      return 'size-6 rounded-full'
    },
    softHot() {
      return 'grid size-6 flex-none place-items-center rounded-full text-foreground shadow-[0_0_0_1.5px_hsl(var(--primary)/0.6)]'
    },
    hotWord() {
      return 'rounded-[5px] bg-accent px-1.5 font-semibold text-accent-foreground shadow-[0_0_0_2px_hsl(var(--primary))]'
    },
    panel() {
      return 'mt-2 ml-2.5 flex w-[200px] max-w-full items-center justify-between rounded-[10px] border bg-card px-2.5 py-1.5 text-[12.5px] shadow-[0_6px_16px_-8px_hsl(220_20%_10%/0.3)]'
    },
    select() {
      return 'rounded-md border px-1.5 text-[11.5px]'
    }
  }
}
</script>
