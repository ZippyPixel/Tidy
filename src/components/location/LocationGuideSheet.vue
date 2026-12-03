<template>
  <Drawer :open="open" @update:open="(value) => !value && close()">
    <!-- Phone guidance (design/location-permission SPEC §4): a modal bottom sheet over the
         Settings sheet, built from the same Drawer (vaul-vue on reka-ui, so the two dialogs
         stack: focus and outside clicks belong to the top one). No arrow: the address bar
         can be at the top or the bottom, so the steps name that browser's own controls. -->
    <DrawerPortal>
      <DrawerOverlay class="z-[60] bg-scrim/45" />
      <DrawerContent
        data-location-guide
        data-guide-sheet
        class="fixed inset-x-0 bottom-0 z-[60] flex max-h-[85vh] max-h-[85dvh] flex-col rounded-t-[20px] bg-popover text-popover-foreground shadow-[0_-8px_32px_-8px_hsl(220_20%_10%/0.3)] outline-none"
        @open-auto-focus.prevent="focusTitle"
        @close-auto-focus.prevent="returnFocus"
      >
        <div aria-hidden="true" class="flex h-6 flex-none items-center justify-center">
          <div class="h-1 w-8 rounded-full bg-muted-foreground/45" />
        </div>

        <div class="min-h-0 overflow-auto overscroll-contain px-5 pb-2">
          <template v-if="!success">
            <DrawerTitle
              ref="title"
              tabindex="-1"
              class="mt-1 text-lg font-semibold leading-6 outline-none"
            >
              {{ $t('location.guide.title') }}
            </DrawerTitle>
            <span
              data-browser-chip
              class="mb-3 mt-2 inline-flex whitespace-nowrap rounded-full bg-muted px-2.5 py-[3px] text-xs font-medium text-muted-foreground"
              >{{ $t(guide.chip) }}</span
            >
            <BrowserBar :browser="browser" phone />
            <DrawerDescription class="mb-2.5 mt-3 text-[13px] leading-[19px] text-muted-foreground">
              {{ $t('location.guide.body') }}
            </DrawerDescription>
            <LocationSteps :steps="guide.steps" />
            <p
              v-if="guide.note"
              data-guide-note
              class="mt-3 flex gap-2 rounded-[var(--radius)] bg-surface-raised px-3 py-2.5 text-[12.5px] leading-[18px] text-muted-foreground"
            >
              <AppIcon name="info" :size="16" class="mt-px flex-none" />
              <span>
                <template v-for="(part, j) in noteParts" :key="j">
                  <span v-if="part.bold" class="font-semibold">{{ part.text }}</span>
                  <template v-else>{{ part.text }}</template>
                </template>
              </span>
            </p>
            <p
              class="flex items-center gap-1.5 pb-0.5 pt-3.5 text-[12.5px] leading-4 text-muted-foreground"
            >
              <span
                aria-hidden="true"
                class="size-3.5 flex-none rounded-full border-[1.5px] border-muted-foreground/30 border-t-muted-foreground motion-safe:animate-spin"
              />
              {{ $t('location.guide.waiting') }}
            </p>
            <p
              v-if="phase === 'still'"
              data-guide-still
              role="status"
              class="flex items-start gap-1.5 pt-2.5 text-[12.5px] leading-[18px] text-foreground"
            >
              <AppIcon name="info" :size="16" class="mt-px flex-none text-primary" />
              {{ $t('location.guide.still') }}
            </p>
          </template>

          <div v-else data-guide-success class="pb-7 pt-2">
            <div
              aria-hidden="true"
              class="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground motion-safe:animate-[tidy-pop_300ms_var(--ease-standard)]"
            >
              <AppIcon name="check" :size="22" :stroke-width="2.5" />
            </div>
            <DrawerTitle
              ref="okTitle"
              tabindex="-1"
              class="mt-3 text-lg font-semibold leading-6 outline-none"
            >
              {{ $t('location.guide.success') }}
            </DrawerTitle>
            <DrawerDescription class="text-[13px] leading-[19px] text-muted-foreground">
              {{ $t('location.guide.successSub') }}
            </DrawerDescription>
          </div>
        </div>

        <div
          v-if="!success"
          class="flex flex-none flex-col gap-1 border-t px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3"
        >
          <button
            type="button"
            data-guide-allowed
            :aria-disabled="checking ? 'true' : undefined"
            class="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-[filter] duration-200 ease-standard hover:brightness-[1.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-disabled:opacity-70"
            @click="confirm"
          >
            <span
              v-if="checking"
              aria-hidden="true"
              class="size-3.5 rounded-full border-[1.5px] border-primary-foreground/30 border-t-primary-foreground motion-safe:animate-spin"
            />
            {{ checking ? $t('location.guide.checking') : $t('location.guide.allowed') }}
          </button>
          <button
            type="button"
            data-guide-not-now
            class="h-11 w-full rounded-full px-5 text-sm font-semibold text-foreground transition-colors duration-200 ease-standard hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            @click="close"
          >
            {{ $t('location.guide.notNow') }}
          </button>
        </div>
      </DrawerContent>
    </DrawerPortal>
  </Drawer>
</template>

<script>
import { mapActions } from 'pinia'
import { DrawerContent, DrawerDescription, DrawerPortal, DrawerTitle } from 'vaul-vue'
import { Drawer, DrawerOverlay } from '@/components/ui/drawer'
import AppIcon from '@/components/common/AppIcon.vue'
import BrowserBar from '@/components/location/BrowserBar.vue'
import LocationSteps from '@/components/location/LocationSteps.vue'
import guideSurface from '@/components/location/guideSurface'
import useLocationStore from '@/stores/location'
import { boldParts } from '@/utils/geoPermission'

export default {
  name: 'LocationGuideSheet',
  components: {
    AppIcon,
    BrowserBar,
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerOverlay,
    DrawerPortal,
    DrawerTitle,
    LocationSteps
  },
  mixins: [guideSurface],
  computed: {
    phase() {
      return this.storeGuide.phase
    },
    checking() {
      return this.phase === 'checking'
    },
    noteParts() {
      return this.guide.note ? boldParts(this.$t(this.guide.note)) : []
    }
  },
  watch: {
    open: {
      handler(open) {
        if (open) this.rememberOpener()
      },
      immediate: true
    },
    success(ok) {
      if (ok) this.$nextTick(() => this.$refs.okTitle?.$el?.focus?.({ preventScroll: true }))
    }
  },
  methods: {
    ...mapActions(useLocationStore, ['confirmAllowed']),
    focusTitle() {
      this.$nextTick(() => this.$refs.title?.$el?.focus?.({ preventScroll: true }))
    },
    confirm() {
      if (!this.checking) this.confirmAllowed()
    }
  }
}
</script>
