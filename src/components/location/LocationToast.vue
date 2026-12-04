<template>
  <div
    role="status"
    aria-live="polite"
    class="pointer-events-none fixed inset-x-0 bottom-[calc(16px+env(safe-area-inset-bottom))] z-[70] flex justify-center px-3 md:bottom-auto md:top-20 md:px-4"
  >
    <!-- One toast at a time (design/location-permission SPEC §5): an overlay, never in
         the page's flow. The live region is always there, so screen readers hear each new
         one. Desktop: centred under the header. Phone: at the bottom, above the safe area. -->
    <Transition
      enter-active-class="transition [transition-duration:250ms] ease-standard motion-reduce:duration-0"
      leave-active-class="transition [transition-duration:250ms] ease-standard motion-reduce:duration-0"
      enter-from-class="translate-y-2 opacity-0 md:-translate-y-2"
      leave-to-class="translate-y-2 opacity-0 md:-translate-y-2"
    >
      <div
        v-if="toast"
        :key="toast.id"
        data-location-toast
        class="pointer-events-auto grid min-h-12 w-full grid-cols-[20px_minmax(0,1fr)_44px] items-center gap-x-2.5 rounded-tile bg-inverse-surface py-1.5 pl-4 pr-1.5 text-sm leading-5 text-inverse-foreground shadow-[0_10px_30px_-10px_hsl(220_20%_10%/0.45)] md:flex md:w-max md:max-w-[560px]"
        @mouseenter="pause('hover')"
        @mouseleave="resume('hover')"
        @focusin="pause('focus')"
        @focusout="resume('focus')"
      >
        <AppIcon
          v-if="toast.icon"
          :name="toast.icon"
          :size="20"
          class="col-start-1 row-start-1 flex-none self-start opacity-90 md:self-center"
        />
        <p class="col-start-2 row-start-1 min-w-0 py-1 md:flex-1">{{ $t(toast.key) }}</p>
        <button
          v-if="toast.action"
          type="button"
          data-toast-action
          class="col-[2/4] row-start-2 mr-1 h-11 justify-self-end whitespace-nowrap rounded-full px-3 font-semibold text-inverse-primary hover:bg-inverse-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inverse-primary md:mr-0"
          @click="runToastAction(toast)"
        >
          {{
            toast.action === 'howToAllow'
              ? $t('location.toast.howToAllow')
              : $t('location.toast.tryAgain')
          }}
        </button>
        <button
          type="button"
          data-toast-dismiss
          :aria-label="$t('common.dismiss')"
          class="col-start-3 row-start-1 flex size-11 flex-none items-center justify-center self-start rounded-full hover:bg-inverse-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inverse-primary md:self-center"
          @click="dismissToast(toast.id)"
        >
          <AppIcon name="x" :size="18" />
        </button>
      </div>
    </Transition>
  </div>
</template>

<script>
import { mapActions, mapState } from 'pinia'
import AppIcon from '@/components/common/AppIcon.vue'
import useLocationStore from '@/stores/location'

/** a toast stays this long (SPEC §5) */
export const TOAST_MS = 7000
/** after hover or focus leaves it, it stays this much longer */
export const TOAST_RESUME_MS = 4000

export default {
  name: 'LocationToast',
  components: { AppIcon },
  data() {
    return { held: { hover: false, focus: false } }
  },
  computed: {
    ...mapState(useLocationStore, ['toast'])
  },
  watch: {
    'toast.id': {
      handler(id) {
        this.held = { hover: false, focus: false }
        this.schedule(id ? TOAST_MS : null)
      },
      immediate: true
    }
  },
  beforeUnmount() {
    clearTimeout(this.timer)
  },
  methods: {
    ...mapActions(useLocationStore, ['dismissToast', 'runToastAction']),
    schedule(ms) {
      clearTimeout(this.timer)
      if (!ms || !this.toast) return
      const id = this.toast.id
      this.timer = setTimeout(() => this.dismissToast(id), ms)
    },
    pause(why) {
      this.held[why] = true
      clearTimeout(this.timer)
    },
    resume(why) {
      this.held[why] = false
      if (!this.held.hover && !this.held.focus) this.schedule(TOAST_RESUME_MS)
    }
  }
}
</script>
