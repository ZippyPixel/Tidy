<template>
  <!-- isolated, so the time controls in the hero (sky/TimeDock) float over the sections after it
       and stay under the header and dialogs -->
  <div class="isolate">
    <!-- The page is a function of { place, instant }, both kept in the URL (utils/skyRoute). It
         opens in the night sky with the moon and comes down through the horizon to the ground:
         sky is always dark, everything below it follows the theme. -->
    <SkeletonGate v-slot="{ showSkeleton, fadeClass }" :loading="loading">
      <p role="status" class="sr-only">{{ showSkeleton ? $t('loading.sky') : '' }}</p>
      <p v-if="place && sky && !showSkeleton" data-summary aria-live="polite" class="sr-only">
        {{ summary }}
      </p>

      <section
        v-if="failed || (!place && !showSkeleton)"
        class="dark bg-night text-foreground"
        :data-failed="failed ? '' : undefined"
        :data-no-place="failed ? undefined : ''"
      >
        <div
          class="page-gutter mx-auto flex min-h-[72svh] max-w-7xl flex-col items-start justify-end gap-6 pb-16 pt-[calc(6rem+env(safe-area-inset-top))] md:pb-24"
        >
          <NuxtLink
            to="/"
            class="-ml-2 mb-auto inline-flex h-11 items-center gap-0.5 rounded-full pl-1 pr-3 text-sm font-medium text-muted-foreground outline-ring hover:text-foreground focus-visible:outline focus-visible:outline-2"
          >
            <AppIcon name="chevron-left" :size="18" :stroke-width="2" />
            <span>{{ $t('tides.page.back') }}</span>
          </NuxtLink>
          <h1
            class="text-[clamp(2.75rem,1.55rem+4.6vw,5.5rem)] font-semibold leading-none tracking-[-0.035em]"
          >
            {{ $t('sky.title') }}
          </h1>
          <p class="max-w-[40ch] text-lg leading-7 text-muted-foreground">
            {{ $t(failed ? 'sky.failed' : 'sky.noPlace') }}
          </p>
          <button
            v-if="!failed"
            type="button"
            data-choose-place
            aria-haspopup="dialog"
            class="inline-flex h-12 flex-none items-center whitespace-nowrap rounded-full bg-primary px-6 text-[15px] font-semibold text-primary-foreground outline-ring focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            @click="openExplorer($event)"
          >
            {{ $t('sky.choosePlace') }}
          </button>
        </div>
      </section>

      <template v-else>
        <SkyHero
          :busy="showSkeleton || !sky"
          :place="place"
          :away="away"
          :home-name="home?.name ?? ''"
          :t="t"
          :now-ms="nowMs"
          :tz="tz"
          :live="live"
          :sky="sky"
          :day="sky && day"
          :ahead="sky && ahead"
          :now="sky && now"
          @commit="commit"
          @preview="preview"
          @live="goLive"
          @open-place="openExplorer"
          @reset-place="resetPlace"
        />
        <SkySkeleton v-if="showSkeleton || !sky" />
        <div v-else :class="fadeClass">
          <SkyPathChart
            :t="t"
            :tz="tz"
            :day="day"
            :next-day="nextDay"
            :now="now"
            :north="view.north"
            @preview="preview($event == null ? null : atMinute(t, tz, $event))"
            @commit="commit(atMinute(t, tz, $event))"
          />
          <WhereToLook
            :t="t"
            :tz="tz"
            :day="day"
            :next-day="nextDay"
            :now="now"
            :north="view.north"
          />
          <SunCard :t="t" :tz="tz" :day="day" :prev-day="prevDay" :now="now" />
          <MoonCard
            :t="t"
            :tz="tz"
            :sky="sky"
            :day="day"
            :ahead="ahead"
            :now="now"
            @commit="commit"
          />
          <SunEarthMoon
            :t="t"
            :tz="tz"
            :now="now"
            :place="place"
            :sky="sky"
            :north="view.north"
            @preview="preview"
            @commit="commit"
          />
          <PrayerTimes :t="t" :tz="tz" :sky="sky" :ds="ds" />
          <PlanetsCard :t="t" :tz="tz" :day="day" :now="now" />
          <ComingUp
            :tz="tz"
            :now="nowMs"
            :sky="sky"
            :ds="ds"
            :place-name="place.name"
            :lat="place.lat"
            @commit="commit"
          />
          <footer class="page-gutter mx-auto max-w-7xl">
            <div
              class="flex max-w-[78ch] flex-col gap-2 border-t pt-6 text-[13px] leading-[19px] text-muted-foreground [text-wrap:pretty]"
            >
              <p>{{ $t('sky.footer', { place: place.name }) }}</p>
              <p>{{ $t('sky.footerData') }}</p>
            </div>
          </footer>
        </div>
      </template>
    </SkeletonGate>

    <ClientOnly>
      <StationExplorer
        v-if="explorerMounted"
        kind="places"
        :open="explorerOpen"
        :opener="explorerOpener"
        :selected="place"
        :home="coords"
        @pick="pendingPlace = $event"
        @close="onExplorerClosed"
      />
    </ClientOnly>
  </div>
</template>

<script>
import { defineAsyncComponent, markRaw, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { mapState } from 'pinia'
import AppIcon from '@/components/common/AppIcon.vue'
import SkeletonGate from '@/components/common/SkeletonGate.vue'
import SkySkeleton from '@/components/skeletons/SkySkeleton.vue'
import ComingUp from '@/components/sky/ComingUp.vue'
import MoonCard from '@/components/sky/MoonCard.vue'
import PlanetsCard from '@/components/sky/PlanetsCard.vue'
import PrayerTimes from '@/components/sky/PrayerTimes.vue'
import SkyHero from '@/components/sky/SkyHero.vue'
import SkyPathChart from '@/components/sky/SkyPathChart.vue'
import SunCard from '@/components/sky/SunCard.vue'
import SunEarthMoon from '@/components/sky/SunEarthMoon.vue'
import WhereToLook from '@/components/sky/WhereToLook.vue'
import skyMixin from '@/mixins/skyMixin'
import useWeatherStore from '@/stores/weather'
import { renderNow } from '@/utils/renderClock'
import {
  atMinute,
  createSky,
  dayStart,
  dayStartAt,
  formatT,
  nextDayStart,
  nextEvent,
  parseT,
  phaseKey
} from '@/utils/sky'
import {
  homePlace,
  placeFromQuery,
  samePlace,
  timeFromQuery,
  withPlace,
  withTime
} from '@/utils/skyRoute'

// the header floats over the night sky at the top (module level, like share.vue: it is a macro)
definePageMeta({ layout: 'immersive' })

const LIVE_TICK_MS = 30000

export default {
  name: 'SunMoonPage',
  components: {
    AppIcon,
    SkeletonGate,
    SkySkeleton,
    // the globe and its data only load when someone opens it
    StationExplorer: defineAsyncComponent(() => import('@/components/tides/StationExplorer.vue')),
    ComingUp,
    MoonCard,
    PlanetsCard,
    PrayerTimes,
    SkyPathChart,
    SunCard,
    SkyHero,
    SunEarthMoon,
    WhereToLook
  },
  mixins: [skyMixin],
  setup() {
    const { t } = useI18n()
    useHead({ title: () => `${t('sky.title')} · Tidy` })
    // astronomy-engine, imported only on this page and only in the browser
    return { astronomy: shallowRef(null) }
  },
  data() {
    return {
      nowMs: renderNow(),
      failed: false,
      // the instant under the pointer while dragging; the URL changes on release
      dragT: null,
      explorerMounted: false,
      explorerOpen: false,
      explorerOpener: null,
      // set while the finder closes: on a phone that takes a history step
      pendingPlace: null
    }
  },
  computed: {
    ...mapState(useWeatherStore, ['coords', 'weatherPending']),
    home() {
      return homePlace(this.coords)
    },
    urlPlace() {
      return placeFromQuery(this.$route.query)
    },
    place() {
      return this.urlPlace ?? this.home
    },
    away() {
      return !!this.urlPlace && !samePlace(this.urlPlace, this.home)
    },
    tz() {
      return this.place?.tz ?? 'UTC'
    },
    /** the chosen instant from the URL, or null when live */
    chosenT() {
      const text = timeFromQuery(this.$route.query)
      return text && this.place ? parseT(text, this.tz) : null
    },
    live() {
      return this.chosenT == null
    },
    /** what every card shows: the drag, else the chosen instant, else now */
    t() {
      return this.dragT ?? this.chosenT ?? this.nowMs
    },
    loading() {
      if (this.failed) return false
      if (!this.place) return this.weatherPending
      return !this.astronomy
    },
    sky() {
      return this.astronomy && this.place ? markRaw(createSky(this.astronomy, this.place)) : null
    },
    ds() {
      return dayStart(this.t, this.tz)
    },
    day() {
      return this.sky.day(this.ds)
    },
    nextDay() {
      return this.sky.day(nextDayStart(this.ds, this.tz))
    },
    prevDay() {
      return this.sky.day(dayStartAt(this.ds, this.tz, -1))
    },
    ahead() {
      return this.sky.ahead(this.ds)
    },
    /** positions at the instant: the one thing recomputed on every frame of a drag */
    now() {
      return this.sky.instant(this.t)
    },
    /** which way the moon is turned and lit (utils/moonView) */
    view() {
      return this.sky.moonView(this.t)
    },
    // announced to screen readers, so it follows the released instant, not the drag
    summary() {
      if (!this.sky) return ''
      const t = this.chosenT ?? this.nowMs
      const ds = dayStart(t, this.tz)
      const day = this.sky.day(ds)
      const next = this.sky.day(nextDayStart(ds, this.tz))
      const at = this.sky.instant(t)
      const up = at.sun.alt > -0.833
      const event = nextEvent(
        [
          ['rise', day.sun.rise],
          ['set', day.sun.set],
          ['rise', next.sun.rise],
          ['set', next.sun.set]
        ],
        t
      )
      return this.$t('sky.summary', {
        date: this.skyDate(t, this.tz, { weekday: 'long', month: 'long', day: 'numeric' }),
        time: this.skyClock(t, this.tz),
        sun: this.$t(up ? 'sky.sunUp' : 'sky.sunDown'),
        next: this.skyNextText(event, up, t, this.tz),
        phase: this.$t(`sky.phases.${phaseKey(at.phase)}`)
      })
    }
  },
  mounted() {
    this.nowMs = Date.now()
    this.loadAstronomy()
    this.timer = setInterval(() => {
      // live mode follows it; a chosen moment still needs "today" (date tag, "in N days")
      if (this.dragT == null) this.nowMs = Date.now()
    }, LIVE_TICK_MS)
  },
  beforeUnmount() {
    clearInterval(this.timer)
    if (this.frame) cancelAnimationFrame(this.frame)
  },
  methods: {
    atMinute,
    async loadAstronomy() {
      try {
        this.astronomy = markRaw(await import('astronomy-engine'))
      } catch {
        this.failed = true
      }
    },
    query(next) {
      return this.$router.replace({ query: next })
    },
    // drags redraw at most once per animation frame; null is a drag that came to nothing
    preview(t) {
      this.pendingT = t
      if (this.frame) return
      this.frame = requestAnimationFrame(() => {
        this.frame = null
        this.dragT = this.pendingT
      })
    },
    async commit(t) {
      if (this.frame) cancelAnimationFrame(this.frame)
      this.frame = null
      this.dragT = t
      await this.query(withTime(this.$route.query, formatT(t, this.tz)))
      this.dragT = null
    },
    goLive() {
      this.nowMs = Date.now()
      this.query(withTime(this.$route.query, null))
    },
    // `t` is the place's wall clock, so keeping it keeps the chosen clock time in the new zone
    resetPlace() {
      this.query(withPlace(this.$route.query, null))
    },
    openExplorer(event) {
      this.explorerOpener = event?.currentTarget ?? null
      this.explorerMounted = true
      this.explorerOpen = true
    },
    // only change the URL once the finder has closed (and taken its history step on a phone)
    onExplorerClosed() {
      this.explorerOpen = false
      const place = this.pendingPlace
      this.pendingPlace = null
      if (!place) return
      this.query(withPlace(this.$route.query, samePlace(place, this.home) ? null : place))
    }
  }
}
</script>
