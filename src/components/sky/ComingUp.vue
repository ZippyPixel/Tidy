<template>
  <!-- A timeline from the chosen day, EVENT_YEARS ahead at most, a page at a time. In the page's
       own flow, so the next page only loads when asked for and the foot of the page stays in reach -->
  <SkySection
    data-ahead-section
    :title="$t('sky.ahead.title')"
    inner-class="grid gap-x-10 gap-y-8 lg:grid-cols-12"
  >
    <template #heading="{ titleId }">
      <div class="lg:col-span-4">
        <SkyHeading
          :id="titleId"
          :title="$t('sky.ahead.title')"
          :line="$t('sky.ahead.line')"
          class="sky-reveal lg:sticky lg:top-28"
        />
      </div>
    </template>

    <div class="sky-reveal min-w-0 lg:col-span-8">
      <ol data-ahead-list :aria-label="$t('sky.ahead.listLabel')" class="relative flex flex-col">
        <li v-for="row in rows" :key="row.id" class="group/item relative">
          <span
            aria-hidden="true"
            class="absolute bottom-0 left-[5px] top-0 border-l border-border group-first/item:top-7 md:left-[185px]"
          />
          <button
            type="button"
            data-ahead
            aria-haspopup="dialog"
            class="relative grid w-full gap-x-6 gap-y-1 rounded-lg py-4 pl-7 pr-2 text-left outline-ring hover:bg-foreground/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 md:grid-cols-[156px_minmax(0,1fr)] md:gap-x-[52px] md:pl-0 md:pr-4"
            @click="open(row, $event)"
          >
            <span
              aria-hidden="true"
              class="absolute left-0 top-[23px] size-[11px] rounded-full ring-4 ring-background md:left-[180px]"
              :class="row.dot"
            />
            <span
              class="flex items-baseline gap-x-2.5 text-sm leading-[22px] tabular-nums md:flex-col md:items-end md:gap-0 md:text-right"
            >
              <span data-ahead-date class="whitespace-nowrap font-semibold md:text-[15px]">{{
                row.date
              }}</span>
              <span data-ahead-in class="whitespace-nowrap text-muted-foreground">{{
                row.in
              }}</span>
            </span>
            <span class="flex min-w-0 flex-col gap-0.5">
              <span
                class="text-[clamp(1.125rem,1.05rem+0.4vw,1.375rem)] font-medium leading-[1.35] tracking-[-0.005em]"
                >{{ row.label }}</span
              >
              <span
                class="max-w-[62ch] text-[15px] leading-[22px] tabular-nums text-muted-foreground [text-wrap:pretty]"
                >{{ row.sub }}</span
              >
            </span>
          </button>
        </li>
      </ol>

      <!-- the next page is being worked out: two rows in the loaded rows' shape -->
      <div v-if="loading" data-ahead-loading aria-hidden="true" class="flex flex-col">
        <div
          v-for="i in 2"
          :key="i"
          class="grid gap-x-[52px] gap-y-2 py-5 pl-7 md:grid-cols-[156px_minmax(0,1fr)] md:pl-0"
        >
          <span class="flex flex-col gap-2 md:items-end"
            ><Skeleton class="h-3.5 w-28" /><Skeleton class="h-2.5 w-16"
          /></span>
          <span class="flex flex-col gap-2"
            ><Skeleton class="h-4 w-48" /><Skeleton class="h-3 w-72 max-w-full"
          /></span>
        </div>
      </div>
      <button
        v-if="!done && !loading"
        type="button"
        data-ahead-more
        class="mt-4 h-11 rounded-full border px-5 text-sm font-semibold outline-ring hover:bg-foreground/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 md:ml-[208px]"
        @click="loadMore"
      >
        {{ $t('sky.ahead.more') }}
      </button>
      <p
        v-if="done"
        data-ahead-end
        class="mt-4 pl-7 text-sm leading-5 text-muted-foreground md:pl-[208px]"
      >
        {{
          $t('sky.ahead.end', { date: skyDate(horizon, tz, { month: 'long', year: 'numeric' }) })
        }}
      </p>
      <p role="status" class="sr-only">{{ loading ? $t('sky.ahead.loading') : '' }}</p>

      <DetailModalShell
        ref="shell"
        :value="selected"
        :opener="opener"
        history-key="tidySkyEvent"
        @close="onClosed"
      >
        <template #default="{ value }">
          <SkyEventDetail
            :event="value.event"
            :label="value.label"
            :sub="value.sub"
            :place-name="placeName"
            :tz="tz"
            :now="now"
            :sky="sky"
            @jump="jump"
          />
        </template>
      </DetailModalShell>
    </div>
  </SkySection>
</template>

<script>
import DetailModalShell from '@/components/common/DetailModalShell.vue'
import { Skeleton } from '@/components/ui/skeleton'
import skyMixin from '@/mixins/skyMixin'
import skyEventMixin from '@/mixins/skyEventMixin'
import { EVENT_PAGE } from '@/utils/sky'
import SkyEventDetail from './SkyEventDetail.vue'
import SkyHeading from './SkyHeading.vue'
import SkySection from './SkySection.vue'

// sun events, moon events and showers, told apart by the dot on the line
const DOTS = {
  solar: 'bg-sun-arc',
  season: 'bg-sun-arc',
  lunar: 'bg-moon-arc',
  perigee: 'bg-moon-arc',
  apogee: 'bg-moon-arc',
  shower: 'bg-primary'
}

export default {
  name: 'ComingUp',
  components: { DetailModalShell, Skeleton, SkyEventDetail, SkyHeading, SkySection },
  mixins: [skyMixin, skyEventMixin],
  props: {
    tz: { type: String, required: true },
    /** the real clock: "in N days" counts from today, not from the chosen day */
    now: { type: Number, required: true },
    /** createSky() for the place, and the start of the chosen local day */
    sky: { type: Object, required: true },
    ds: { type: Number, required: true },
    /** where we are, for "visible from …" */
    placeName: { type: String, required: true },
    lat: { type: Number, required: true }
  },
  emits: ['commit'],
  data() {
    return { items: [], done: false, loading: false, horizon: 0, selected: null, opener: null }
  },
  computed: {
    rows() {
      return this.items.map((event) => ({
        id: event.id,
        event,
        dot: DOTS[event.kind],
        ...this.describe(event),
        date: this.eventDate(event.t),
        in: this.eventIn(event.t)
      }))
    }
  },
  watch: {
    sky() {
      this.reset()
    },
    ds() {
      this.reset()
    }
  },
  created() {
    this.reset()
  },
  beforeUnmount() {
    clearTimeout(this.pageTimer)
  },
  methods: {
    // a day's feed is cached by createSky, so coming back to a day keeps what was loaded
    reset() {
      clearTimeout(this.pageTimer)
      this.loading = false
      this.feed = this.sky.events(this.ds)
      if (!this.feed.items.length) this.feed.more(EVENT_PAGE)
      this.sync()
    },
    sync() {
      this.items = this.feed.items.slice()
      this.done = this.feed.done
      this.horizon = this.feed.horizon
    },
    // the work runs after the skeleton rows have painted, so scrolling never stalls
    loadMore() {
      if (this.done || this.loading) return
      this.loading = true
      const feed = this.feed
      this.pageTimer = setTimeout(() => {
        if (feed !== this.feed) return
        feed.more(EVENT_PAGE)
        this.loading = false
        this.sync()
      }, 0)
    },
    open(row, event) {
      this.opener = event?.currentTarget ?? null
      this.selected = { event: row.event, label: row.label, sub: row.sub }
    },
    // the URL changes only once the surface has closed, and on a phone taken its history
    // step with it: sooner would race that step (as with the station finder)
    jump(t) {
      this.pendingJump = t
      this.$refs.shell.requestClose()
    },
    onClosed() {
      this.selected = null
      const t = this.pendingJump
      this.pendingJump = null
      if (t != null) this.$emit('commit', t)
    }
  }
}
</script>
