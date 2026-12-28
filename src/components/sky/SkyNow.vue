<template>
  <!-- The chosen moment, kept in sight once the time controls have scrolled away: everything
       further down the page is drawn for it. The middle goes back up to the controls. -->
  <Transition
    enter-active-class="transition duration-300 ease-tidy motion-reduce:transition-none"
    leave-active-class="transition duration-200 ease-standard motion-reduce:transition-none"
    enter-from-class="translate-y-3 opacity-0"
    leave-to-class="translate-y-3 opacity-0"
  >
    <div
      v-if="shown"
      data-now
      role="group"
      :aria-label="$t('sky.bar.label')"
      class="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-20 flex h-12 -translate-x-1/2 items-center rounded-full border bg-popover/90 px-0.5 text-popover-foreground shadow-[0_8px_28px_-8px_hsl(220_40%_3%/0.45)] backdrop-blur-md"
    >
      <button
        type="button"
        data-now-prev
        :aria-label="$t('sky.bar.previousDay')"
        :class="round"
        @click="$emit('commit', shiftDays(t, tz, -1))"
      >
        <AppIcon name="chevron-left" :size="18" :stroke-width="2" />
      </button>
      <button
        type="button"
        data-now-time
        :title="$t('sky.hero.change')"
        class="h-11 whitespace-nowrap rounded-full px-2 text-sm font-semibold tabular-nums outline-ring hover:bg-foreground/[0.06] focus-visible:outline focus-visible:outline-2"
        @click="toControls"
      >
        {{ text }}<span class="sr-only">. {{ $t('sky.hero.change') }}</span>
      </button>
      <button
        type="button"
        data-now-next
        :aria-label="$t('sky.bar.nextDay')"
        :class="round"
        @click="$emit('commit', shiftDays(t, tz, 1))"
      >
        <AppIcon name="chevron-right" :size="18" :stroke-width="2" />
      </button>
      <button
        v-if="!live"
        type="button"
        data-now-live
        :aria-label="$t('sky.bar.backToNow')"
        :title="$t('sky.bar.backToNow')"
        :class="[round, 'text-primary']"
        @click="$emit('live')"
      >
        <AppIcon name="rotate-ccw" :size="17" :stroke-width="2" />
      </button>
    </div>
  </Transition>
</template>

<script>
import AppIcon from '@/components/common/AppIcon.vue'
import skyMixin from '@/mixins/skyMixin'
import { prefersReducedMotion } from '@/utils/astro'
import { shiftDays } from '@/utils/sky'

export default {
  name: 'SkyNow',
  components: { AppIcon },
  mixins: [skyMixin],
  props: {
    t: { type: Number, required: true },
    tz: { type: String, required: true },
    live: { type: Boolean, default: true }
  },
  emits: ['commit', 'live'],
  data() {
    return {
      shown: false,
      round:
        'flex size-11 flex-none items-center justify-center rounded-full outline-ring hover:bg-foreground/[0.06] focus-visible:outline focus-visible:outline-2'
    }
  },
  computed: {
    text() {
      return this.$t('sky.hero.when', {
        date: this.skyDate(this.t, this.tz, { weekday: 'short', month: 'short', day: 'numeric' }),
        time: this.skyClock(this.t, this.tz)
      })
    }
  },
  mounted() {
    this.bar = document.querySelector('[data-time-bar]')
    if (!this.bar || typeof IntersectionObserver === 'undefined') return
    // everything below the viewport counts as in view, so the only edge it can cross is the top
    // one: a jump from below the fold to past it (or back) is still reported
    this.observer = new IntersectionObserver(
      ([entry]) => {
        this.shown = !entry.isIntersecting
      },
      { rootMargin: '0px 0px 1000000px 0px' }
    )
    this.observer.observe(this.bar)
  },
  beforeUnmount() {
    this.observer?.disconnect()
  },
  methods: {
    shiftDays,
    toControls() {
      this.bar?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'center'
      })
      this.bar?.querySelector('[data-date]')?.focus({ preventScroll: true })
    }
  }
}
</script>
