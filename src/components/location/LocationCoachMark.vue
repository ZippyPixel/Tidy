<template>
  <Teleport to="body">
    <!-- Desktop coach mark (design/location-permission SPEC §3): pinned to the viewport's
         top-left with its arrow at x = 132px, pointing up at the browser's site-info button,
         which no page can draw on. Non-modal: no scrim, the page stays usable. A teleported
         fixed element rather than a Popover, since it anchors to the viewport. -->
    <Transition
      enter-active-class="transition duration-[250ms] ease-standard motion-reduce:duration-0"
      leave-active-class="transition duration-[250ms] ease-standard motion-reduce:duration-0"
      enter-from-class="translate-y-2 opacity-0"
      leave-to-class="translate-y-2 opacity-0"
    >
      <section
        v-if="open"
        ref="callout"
        data-location-guide
        data-coach-mark
        role="dialog"
        aria-modal="false"
        :aria-labelledby="success ? okTitleId : titleId"
        :aria-describedby="success ? undefined : bodyId"
        class="fixed left-4 top-[14px] z-[60] w-80 max-w-[calc(100vw-2rem)] rounded-tile border bg-popover p-4 text-popover-foreground shadow-[0_2px_6px_hsl(220_20%_10%/0.1),0_22px_48px_-12px_hsl(220_20%_10%/0.34)]"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 12"
          class="absolute -top-3 left-[104px] h-3 w-6 overflow-visible motion-safe:animate-[tidy-nudge_1.2s_var(--ease-standard)_350ms_2]"
        >
          <path d="M0 12.5 12 0l12 12.5z" class="fill-popover" />
          <path d="M0 12 12 .7 24 12" class="fill-none stroke-border" />
        </svg>

        <div v-if="!success">
          <BrowserBar :browser="browser" />
          <h2
            :id="titleId"
            ref="title"
            tabindex="-1"
            class="mt-3.5 text-base font-semibold leading-[22px] outline-none"
          >
            {{ $t('location.guide.title') }}
          </h2>
          <p :id="bodyId" class="mb-2.5 mt-1 text-[13px] leading-[19px] text-muted-foreground">
            {{ $t('location.guide.body') }}
          </p>
          <LocationSteps :steps="guide.steps" />
          <div class="mt-3.5 flex items-center justify-between gap-3">
            <p
              class="flex min-w-0 items-center gap-1.5 text-[12.5px] leading-4 text-muted-foreground"
            >
              <span
                aria-hidden="true"
                class="size-3.5 flex-none rounded-full border-[1.5px] border-muted-foreground/30 border-t-muted-foreground motion-safe:animate-spin"
              />
              <span class="truncate">{{ $t('location.guide.waiting') }}</span>
            </p>
            <button
              type="button"
              data-got-it
              class="h-11 flex-none rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground transition-[filter] duration-200 ease-standard hover:brightness-[.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              @click="close"
            >
              {{ $t('location.guide.gotIt') }}
            </button>
          </div>
        </div>

        <div v-else data-guide-success>
          <div
            aria-hidden="true"
            class="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground motion-safe:animate-[tidy-pop_300ms_var(--ease-standard)]"
          >
            <AppIcon name="check" :size="22" :stroke-width="2.5" />
          </div>
          <h2
            :id="okTitleId"
            ref="okTitle"
            tabindex="-1"
            class="mt-3 text-base font-semibold leading-[22px] outline-none"
          >
            {{ $t('location.guide.success') }}
          </h2>
          <p class="text-[13px] leading-[19px] text-muted-foreground">
            {{ $t('location.guide.successSub') }}
          </p>
        </div>
      </section>
    </Transition>
  </Teleport>
</template>

<script>
import { useId } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import BrowserBar from '@/components/location/BrowserBar.vue'
import LocationSteps from '@/components/location/LocationSteps.vue'
import guideSurface from '@/components/location/guideSurface'

export default {
  name: 'LocationCoachMark',
  components: { AppIcon, BrowserBar, LocationSteps },
  mixins: [guideSurface],
  setup() {
    return { titleId: useId(), okTitleId: useId(), bodyId: useId() }
  },
  watch: {
    open: {
      handler(open, was) {
        if (!open && !was) return
        if (open) {
          this.rememberOpener()
          this.$nextTick(() => {
            this.focusTitle()
            document.addEventListener('pointerdown', this.onPointerDownOutside, true)
            document.addEventListener('keydown', this.onKeydown)
          })
        } else {
          this.removeListeners()
          // the switch (or ⌖) is outside the callout, so it can take focus while it fades
          this.$nextTick(() => this.returnFocus())
        }
      },
      immediate: true
    },
    success(ok) {
      if (ok) this.$nextTick(() => this.$refs.okTitle?.focus({ preventScroll: true }))
    }
  },
  beforeUnmount() {
    this.removeListeners()
  },
  methods: {
    focusTitle() {
      this.$refs.title?.focus({ preventScroll: true })
    },
    removeListeners() {
      if (typeof document === 'undefined') return
      document.removeEventListener('pointerdown', this.onPointerDownOutside, true)
      document.removeEventListener('keydown', this.onKeydown)
    },
    onKeydown(event) {
      if (event.key === 'Escape') this.close()
    },
    // a click outside closes it, except on the Precise location row (it toggles it)
    onPointerDownOutside(event) {
      const target = event.target
      if (this.$refs.callout?.contains(target)) return
      if (target?.closest?.('[data-precise-row]')) return
      this.close()
    }
  }
}
</script>
