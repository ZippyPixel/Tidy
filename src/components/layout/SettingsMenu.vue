<template>
  <!-- One trigger; the surface depends on width at open time: a bottom sheet below
       md, a popover from md (design/Tidy Responsive "Settings" rule). -->
  <button
    ref="trigger"
    type="button"
    class="flex size-11 items-center justify-center rounded-full hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    :title="$t('header.settings')"
    :aria-label="$t('header.openSettings')"
    aria-haspopup="dialog"
    :aria-expanded="String(open)"
    @click="open = !open"
  >
    <AppIcon name="settings" :size="21" :stroke-width="1.75" />
  </button>

  <Popover v-if="mounted && isMd" :open="open" @update:open="open = $event">
    <PopoverContent
      :reference="$refs.trigger"
      align="end"
      :side-offset="8"
      class="w-[360px] max-w-[calc(100vw-16px)] rounded-tile p-2"
      :aria-label="$t('header.settings')"
      @interact-outside="keepOpenOnTrigger"
      @close-auto-focus.prevent="$refs.trigger?.focus()"
    >
      <SettingsPages
        :page="page"
        @open-units="openUnits"
        @back="backToMain"
        @navigate="open = false"
        @close="open = false"
      >
        <template #main-header>
          <p class="px-3 pb-1 pt-2 text-sm font-medium text-muted-foreground">{{ $t('header.settings') }}</p>
        </template>
      </SettingsPages>
    </PopoverContent>
  </Popover>

  <DialogRoot v-else-if="mounted" :open="open" @update:open="open = $event">
    <DialogPortal>
      <DialogOverlay
        class="fixed inset-0 z-40 bg-[hsl(220_30%_4%/0.5)] data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
      />
      <DialogContent
        class="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-[28px] bg-popover pb-[calc(16px+env(safe-area-inset-bottom))] pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))] pt-2 text-popover-foreground shadow-[0_-8px_32px_hsl(220_30%_4%/0.2)] outline-none duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom"
        @close-auto-focus.prevent="$refs.trigger?.focus()"
      >
        <div aria-hidden="true" class="mx-auto mb-2 mt-1 h-1 w-9 flex-none rounded-full bg-input" />
        <DialogDescription class="sr-only">{{ $t('header.settingsDescription') }}</DialogDescription>
        <!-- short screens: the pages scroll inside the sheet (1px gutter keeps focus rings) -->
        <div class="-mx-1 min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-1">
          <SettingsPages
            sheet
            :page="page"
            @open-units="openUnits"
            @back="backToMain"
            @navigate="open = false"
            @close="open = false"
          >
            <template #main-header>
              <div class="flex h-12 items-center justify-between pl-3 pr-1">
                <DialogTitle class="text-lg font-semibold">{{ $t('header.settings') }}</DialogTitle>
                <DialogClose
                  class="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  :aria-label="$t('header.close')"
                >
                  <AppIcon name="x" :size="20" />
                </DialogClose>
              </div>
            </template>
          </SettingsPages>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script>
import { useMediaQuery } from '@vueuse/core'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle
} from 'reka-ui'
import AppIcon from '@/components/common/AppIcon.vue'
import SettingsPages from '@/components/layout/SettingsPages.vue'
import { Popover, PopoverContent } from '@/components/ui/popover'

export default {
  name: 'SettingsMenu',
  components: {
    AppIcon,
    SettingsPages,
    Popover,
    PopoverContent,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogOverlay,
    DialogPortal,
    DialogRoot,
    DialogTitle
  },
  setup() {
    // false on the server and in jsdom; the surface is only rendered after mount so
    // SSR (always "phone") and hydration on a wide screen cannot disagree
    return { isMd: useMediaQuery('(min-width: 768px)') }
  },
  data() {
    // page: 'main' | 'units', the page inside the surface (design/units SPEC §7)
    return { open: false, mounted: false, page: 'main' }
  },
  watch: {
    open(open) {
      if (open) {
        window.addEventListener('popstate', this.onPopState)
        return
      }
      window.removeEventListener('popstate', this.onPopState)
      // closed from the Units page (Esc, scrim, ×, the gear): its history entry goes too.
      // The listener is already gone, so that popstate changes nothing here.
      if (this.unitsEntry) {
        this.unitsEntry = false
        history.back()
      }
      // back to Settings for next time, once the surface has animated out
      clearTimeout(this.resetTimer)
      this.resetTimer = setTimeout(() => {
        if (!this.open) this.page = 'main'
      }, 300)
    }
  },
  created() {
    // the phone's history entry for the Units page (not reactive)
    this.unitsEntry = false
    this.resetTimer = null
  },
  mounted() {
    this.mounted = true
  },
  beforeUnmount() {
    window.removeEventListener('popstate', this.onPopState)
    clearTimeout(this.resetTimer)
  },
  methods: {
    // Phone: the back gesture on the Units page returns to Settings, so the page gets a
    // history entry (merged into the state: vue-router keeps its position there), the
    // same pattern as mixins/backToClose.
    openUnits() {
      clearTimeout(this.resetTimer)
      this.page = 'units'
      if (!this.isMd && !this.unitsEntry) {
        history.pushState({ ...history.state, tidySettingsUnits: true }, '')
        this.unitsEntry = true
      }
    },
    backToMain() {
      if (this.unitsEntry) {
        // popstate finishes it
        history.back()
      } else {
        this.page = 'main'
      }
    },
    onPopState() {
      if (this.unitsEntry) {
        this.unitsEntry = false
        this.page = 'main'
      }
    },
    // a press on the trigger is "outside" the popover; let the trigger's own
    // click toggle it instead of closing here and reopening on click
    keepOpenOnTrigger(event) {
      if (this.$refs.trigger?.contains(event.target)) event.preventDefault()
      // the location coach mark sits beside the popover; using it keeps Settings open
      if (event.target?.closest?.('[data-location-guide]')) event.preventDefault()
    }
  }
}
</script>
