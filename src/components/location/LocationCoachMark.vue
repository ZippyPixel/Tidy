<template>
  <Teleport to="body">
    <!-- Desktop coach mark (design/location-permission SPEC §3): pinned under the browser's
         toolbar on the side where its control is (left for the site button, right for the ⋮
         menu). No arrow: a page can't know where the browser draws its buttons (home button,
         side panels, vertical tabs, window size, Safari's centred bar all move them), so the
         drawing inside the card shows the control instead of pointing at a guessed pixel.
         Non-modal: no scrim, the page stays usable. A teleported fixed element rather than a
         Popover, since it anchors to the viewport. -->
    <Transition
      enter-active-class="transition [transition-duration:250ms] ease-standard motion-reduce:duration-0"
      leave-active-class="transition [transition-duration:250ms] ease-standard motion-reduce:duration-0"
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
        :data-side="side"
        :class="side === 'right' ? 'right-4' : 'left-4'"
        class="fixed top-3 z-[60] w-80 max-w-[calc(100vw-2rem)] rounded-tile border bg-popover p-4 text-popover-foreground shadow-[0_2px_6px_hsl(220_20%_10%/0.1),0_22px_48px_-12px_hsl(220_20%_10%/0.34)]"
      >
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

const MENU_RIGHT = ['other']

export default {
  name: 'LocationCoachMark',
  components: { AppIcon, BrowserBar, LocationSteps },
  mixins: [guideSurface],
  setup() {
    return { titleId: useId(), okTitleId: useId(), bodyId: useId() }
  },
  computed: {
    // the ⋮ menu sits at the browser's right edge; every other control is at the left
    side() {
      return MENU_RIGHT.includes(this.browser) ? 'right' : 'left'
    }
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
