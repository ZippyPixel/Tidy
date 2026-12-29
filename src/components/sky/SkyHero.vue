<template>
  <!-- The first screen: the moon as it looks from this place at this instant, its name, when it
       rises and sets, and the time controls. Always night, whatever the theme (like the street
       scene on /wear): the sky is dark, and the ground below it follows the theme. -->
  <section data-hero class="dark relative overflow-x-clip bg-night text-foreground">
    <!-- layers of the page, not of this section: the sky at 0, the moon and the words at 1, and
         the time controls over everything at 20 (sky/TimeDock) -->
    <div aria-hidden="true" class="absolute inset-0 z-0 overflow-hidden">
      <div class="sky-hero-lift absolute inset-0" />
      <div
        class="sky-hero-day absolute inset-0 transition-opacity duration-700 ease-standard motion-reduce:transition-none"
        :style="{ opacity: 1 - darkness }"
      />
      <canvas ref="stars" class="absolute inset-0 block size-full" />
      <!-- into the plain night of the sky path, without a seam -->
      <div class="absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-night to-transparent" />
    </div>

    <div
      class="page-gutter mx-auto flex w-full max-w-7xl flex-col pt-[calc(3.5rem+env(safe-area-inset-top))] md:pt-[calc(4.25rem+env(safe-area-inset-top))] lg:min-h-[100svh]"
    >
      <div
        class="relative z-[1] grid flex-1 grid-cols-1 gap-y-5 pb-6 md:gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:grid-rows-[auto_1fr] lg:gap-x-6 lg:gap-y-0 lg:pb-5 lg:pt-3"
      >
        <div class="z-[1] min-w-0 lg:col-start-1 lg:row-start-1">
          <div class="flex items-center justify-between">
            <NuxtLink
              to="/"
              class="-ml-2 inline-flex h-11 items-center gap-0.5 rounded-full pl-1 pr-3 text-sm font-medium text-muted-foreground outline-ring hover:text-foreground focus-visible:outline focus-visible:outline-2"
            >
              <AppIcon name="chevron-left" :size="18" :stroke-width="2" />
              <span>{{ $t('tides.page.back') }}</span>
            </NuxtLink>
            <ShareButton
              variant="icon"
              origin="sky"
              class="-mr-3 lg:absolute lg:right-0 lg:top-3"
            />
          </div>
          <div class="mt-2 text-[13px] font-medium leading-4 text-muted-foreground lg:mt-4">
            {{ $t('sky.title') }}
          </div>
          <div v-if="!place" data-skeleton class="mt-2.5">
            <Skeleton class="h-6 w-[190px]" />
            <Skeleton class="mt-3 h-3 w-[230px]" />
          </div>
          <template v-else>
            <div class="flex items-center gap-1">
              <h1 data-place-name class="-ml-2 flex min-w-0">
                <button
                  type="button"
                  data-place
                  aria-haspopup="dialog"
                  :aria-label="
                    $t('sky.bar.placeAria', { name: place.name, country: place.country })
                  "
                  class="flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-left text-[clamp(1.375rem,1.1rem+1vw,1.75rem)] font-semibold leading-[1.2] tracking-[-0.01em] outline-ring hover:bg-foreground/[0.06] focus-visible:outline focus-visible:outline-2"
                  @click="$emit('open-place', $event)"
                >
                  <span class="min-w-0 truncate">{{ place.name }}</span>
                  <AppIcon
                    name="globe"
                    :size="18"
                    :stroke-width="1.75"
                    class="flex-none text-muted-foreground"
                  />
                </button>
              </h1>
              <button
                v-if="away && homeName"
                type="button"
                data-home
                :aria-label="$t('sky.bar.home', { name: homeName })"
                :title="$t('sky.bar.home', { name: homeName })"
                class="ml-1 flex size-11 flex-none items-center justify-center rounded-full outline-ring hover:bg-foreground/[0.06] focus-visible:outline focus-visible:outline-2"
                @click="$emit('reset-place')"
              >
                <AppIcon name="locate-fixed" :size="19" :stroke-width="1.75" />
              </button>
            </div>
            <div data-place-tag class="text-sm leading-5 text-muted-foreground">{{ placeTag }}</div>
            <div
              data-when
              class="mt-0.5 min-h-5 text-sm leading-5 tabular-nums text-muted-foreground"
            >
              <Skeleton v-if="busy" class="my-1 h-3 w-[210px]" />
              <template v-else>{{ when }}</template>
            </div>
          </template>
        </div>

        <!-- the moon, slightly right of the middle from lg, where the words stand to its left -->
        <div
          class="relative flex items-center justify-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:justify-start"
        >
          <div
            class="relative w-[min(88vw,30rem,max(15rem,100svh-5rem))] md:w-[min(74vw,38rem,max(15rem,100svh-5rem))] lg:w-[clamp(20rem,calc(100svh-17.5rem),100%)] lg:max-w-full"
          >
            <div
              aria-hidden="true"
              class="sky-hero-glow pointer-events-none absolute -inset-[38%] transition-opacity duration-700 ease-standard motion-reduce:transition-none"
              :style="{ opacity: busy ? 0 : 0.25 + 0.75 * now.lit }"
            />
            <div v-if="busy" class="relative aspect-square">
              <MoonDisc
                :k="0"
                class="absolute inset-[4.25%] size-[91.5%] opacity-60 [--moon-shadow:222_16%_9%]"
              />
            </div>
            <SkyMoon
              v-else
              :t="t"
              :tz="tz"
              :view="view"
              :phase="now.phase"
              :lit="now.lit"
              :tilt="now.tilt"
              :darkness="starlight"
              :value-text="moonText"
              :backdrop="backdrop"
              @preview="$emit('preview', $event)"
              @commit="$emit('commit', $event)"
            />
          </div>
        </div>

        <div
          class="z-[1] min-w-0 [container-type:inline-size] md:max-lg:flex md:max-lg:items-end md:max-lg:justify-between md:max-lg:gap-8 lg:pointer-events-none lg:col-start-1 lg:row-start-2 lg:self-end lg:pb-2 lg:pt-6"
        >
          <template v-if="busy">
            <div class="flex flex-col gap-4">
              <Skeleton class="h-12 w-[260px]" /><Skeleton class="h-6 w-[110px]" />
              <Skeleton class="h-10 w-[230px]" />
            </div>
          </template>
          <template v-else>
            <div class="min-w-0">
              <p data-phase class="whitespace-nowrap font-semibold" :class="phaseClass">
                {{ phaseName }}
              </p>
              <p
                data-lit
                class="mt-3 text-[clamp(1.25rem,1.05rem+0.9vw,1.75rem)] font-medium leading-tight tabular-nums text-foreground/85"
              >
                {{ litText }}
              </p>
            </div>
            <div class="mt-5 md:max-lg:mt-0 md:max-lg:flex-none">
              <!-- fixed columns: "No moonrise this day" must not push the moonset along -->
              <dl class="grid grid-cols-[repeat(2,8rem)] gap-x-4">
                <div v-for="e in events" :key="e.key" :data-event="e.key">
                  <dt class="text-[13px] leading-4 text-muted-foreground">{{ e.label }}</dt>
                  <dd class="mt-1 text-lg font-medium leading-6 tabular-nums">{{ e.value }}</dd>
                </div>
              </dl>
              <p
                data-tilt-note
                class="mt-3 max-w-[34ch] text-[13px] leading-[19px] text-muted-foreground [text-wrap:pretty]"
              >
                {{ $t(moonUp ? 'sky.moon.tiltUp' : 'sky.moon.tiltDown') }}
                {{ $t('sky.hero.drag') }}
              </p>
            </div>
          </template>
        </div>
      </div>

      <div class="pb-6 lg:pb-5">
        <Skeleton v-if="busy" class="h-[268px] w-full rounded-card md:h-[216px] lg:h-[164px]" />
        <TimeDock
          v-else
          :t="t"
          :now="nowMs"
          :tz="tz"
          :live="live"
          :sky="sky"
          :day="day"
          :ahead="ahead"
          :sun-up="now.sun.alt > -0.833"
          @commit="$emit('commit', $event)"
          @preview="$emit('preview', $event)"
          @live="$emit('live')"
        />
      </div>
    </div>
  </section>
</template>

<script>
import AppIcon from '@/components/common/AppIcon.vue'
import ShareButton from '@/components/share/ShareButton.vue'
import { Skeleton } from '@/components/ui/skeleton'
import skyMixin from '@/mixins/skyMixin'
import { phaseKey } from '@/utils/sky'
import MoonDisc from './MoonDisc.vue'
import SkyMoon from './SkyMoon.vue'
import TimeDock from './TimeDock.vue'

export default {
  name: 'SkyHero',
  components: { AppIcon, MoonDisc, ShareButton, Skeleton, SkyMoon, TimeDock },
  mixins: [skyMixin],
  props: {
    /** true while astronomy-engine loads; everything after `homeName` is only read once it has */
    busy: { type: Boolean, default: false },
    place: { type: Object, default: null },
    /** a place other than the forecast location */
    away: { type: Boolean, default: false },
    homeName: { type: String, default: '' },
    t: { type: Number, required: true },
    nowMs: { type: Number, required: true },
    tz: { type: String, required: true },
    live: { type: Boolean, default: true },
    sky: { type: Object, default: null },
    day: { type: Object, default: null },
    ahead: { type: Object, default: null },
    now: { type: Object, default: null }
  },
  emits: ['commit', 'preview', 'live', 'open-place', 'reset-place'],
  data() {
    return { backdrop: null }
  },
  computed: {
    view() {
      return this.sky.moonView(this.t)
    },
    moonUp() {
      return this.now.moon.alt > 0
    },
    /** 0 with the sun well up … 1 once it is dark */
    darkness() {
      if (this.busy || !this.now) return 1
      return Math.max(0, Math.min(1, (6 - this.now.sun.alt) / 18))
    },
    // the stars fade in daylight but never quite go: they show where the moon is among them
    starlight() {
      return 0.32 + 0.68 * this.darkness
    },
    placeTag() {
      const key = this.away ? 'sky.bar.chosen' : 'sky.bar.yours'
      return this.place.country
        ? this.$t(`${key}WithCountry`, { country: this.place.country })
        : this.$t(key)
    },
    when() {
      return this.$t('sky.hero.when', { date: this.dateText, time: this.skyClock(this.t, this.tz) })
    },
    dateText() {
      return this.skyDate(this.t, this.tz, { weekday: 'long', month: 'long', day: 'numeric' })
    },
    phaseName() {
      return this.$t(`sky.phases.${phaseKey(this.now.phase)}`)
    },
    // One line at one size for every phase, so dragging the moon never moves what is around it.
    // The cqw caps fit the longest name to the column: "Waning crescent" is 6.9em wide and
    // "কৃষ্ণপক্ষের কুঁজো চাঁদ" 8.5em, so a longer name needs a smaller cap.
    // Bengali conjuncts need the room that tight display leading takes away.
    phaseClass() {
      return this.$i18n?.locale === 'bn'
        ? 'text-[min(clamp(2.25rem,1.4rem+3.2vw,4rem),11.7cqw)] leading-[1.22] tracking-[-0.01em]'
        : 'text-[min(clamp(2.75rem,min(1.55rem+4.6vw,9.5svh),5.5rem),14.5cqw)] leading-[0.98] tracking-[-0.035em]'
    },
    litText() {
      return this.$t('sky.moon.lit', { n: this.skyNumber(Math.round(this.now.lit * 100)) })
    },
    moonText() {
      return this.$t('sky.hero.moonValue', {
        date: this.dateText,
        phase: this.phaseName,
        lit: this.litText
      })
    },
    events() {
      const { rise, set } = this.day.moon
      const none = { rise: 'sky.moon.noRise', set: 'sky.moon.noSet' }
      return [
        ['rise', rise],
        ['set', set]
      ].map(([key, t]) => ({
        key,
        label: t == null ? this.$t(none[key]) : this.$t(`sky.moon.${key}`),
        value: this.skyClock(t, this.tz)
      }))
    }
  },
  mounted() {
    this.backdrop = this.$refs.stars
  }
}
</script>
