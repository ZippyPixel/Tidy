<template>
  <div class="share-page" :class="{ 'is-dragging': !!drag }">
    <!-- design/TidyShare: the share page. The card is the editor; phones get it full screen with
         Widgets and Settings in drawers over it, md a tabbed column beside it, lg+ three columns. -->
    <span aria-live="polite" class="sr-only">{{ announce }}</span>

    <header class="share-top">
      <button type="button" class="share-back" :aria-label="$t('share.page.back')" @click="goBack">
        <ShareIcon name="arrowBack" :size="20" :stroke-width="2" />
        <span class="hidden md:inline">{{ $t('share.page.back') }}</span>
      </button>
      <span aria-hidden="true" class="hidden h-6 w-px flex-none bg-border md:block" />
      <div class="flex min-w-0 flex-1 flex-col gap-px">
        <h1 class="truncate text-[17px] font-semibold leading-6 tracking-[-0.01em] md:text-lg">
          {{ title }}
        </h1>
        <span class="hidden truncate text-[13px] leading-[18px] text-muted-foreground md:block">{{
          $t('share.page.subtitle')
        }}</span>
      </div>
      <!-- phones: the view toggles live up here -->
      <div class="share-fade-drag flex flex-none items-center gap-0.5 md:hidden">
        <button
          type="button"
          class="share-icon-toggle"
          :aria-pressed="String(grid)"
          :aria-label="$t('share.page.gridLabel')"
          :title="$t('share.page.gridLabel')"
          @click="grid = !grid"
        >
          <ShareIcon name="grid" :size="18" :stroke-width="1.8" />
        </button>
        <button
          v-if="canGuide"
          type="button"
          class="share-icon-toggle"
          :aria-pressed="String(guides)"
          :aria-label="$t('share.page.safeZonesLabel')"
          :title="$t('share.page.safeZonesLabel')"
          @click="guides = !guides"
        >
          <ShareIcon name="guides" :size="18" :stroke-width="2" />
        </button>
      </div>
      <!-- computers: the two actions. Server-rendered and shown by CSS alone, so they are the
           md+ ones whatever isMd says (the server can't match a media query) -->
      <div class="share-dim-drag hidden flex-none items-center gap-2 md:flex">
        <button
          type="button"
          class="share-btn share-btn-secondary h-10 px-4 text-sm"
          :disabled="!ready"
          @click="run(deskButtons.secondary)"
        >
          <ShareIcon :name="iconFor(deskButtons.secondary)" :size="18" :stroke-width="2" />{{
            labelFor(deskButtons.secondary, false)
          }}
        </button>
        <button
          type="button"
          class="share-btn share-btn-primary h-10 px-[18px] text-sm"
          :disabled="!ready"
          @click="run(deskButtons.primary)"
        >
          <ShareIcon :name="iconFor(deskButtons.primary)" :size="18" :stroke-width="2" />{{
            labelFor(deskButtons.primary, false)
          }}
        </button>
      </div>
    </header>

    <!-- the stage is a size container, so the card takes the most room it can in CSS alone -->
    <main class="share-stage" :style="{ '--ratio': ratio }">
      <div class="share-card-col">
        <ClientOnly>
          <div
            v-if="!showSkeleton"
            ref="cardWrap"
            data-vaul-no-drag
            class="share-card-wrap"
            :class="fadeClass"
          >
            <ShareCard
              ref="card"
              v-bind="cardProps"
              edit
              :grid="grid"
              :drag="cardDrag"
              :flash="flash"
              :guides="guides && canGuide"
              :pixel-width="420"
              :layout="cardLayout"
              @widget-click="onWidgetClick"
              @widget-keydown="onWidgetKey"
              @widget-pointerdown="onWidgetDown"
            />
          </div>
          <div v-else class="share-card-wrap">
            <Skeleton class="h-full w-full rounded-none" :style="{ aspectRatio: `1 / ${ratio}` }" />
          </div>
          <template #fallback>
            <div class="share-card-wrap">
              <Skeleton
                class="h-full w-full rounded-none"
                :style="{ aspectRatio: `1 / ${ratio}` }"
              />
            </div>
          </template>
        </ClientOnly>
        <div class="share-dim-drag hidden h-12 flex-none items-center justify-center gap-2 md:flex">
          <button
            type="button"
            class="share-bar-toggle"
            :aria-pressed="String(grid)"
            @click="grid = !grid"
          >
            <ShareIcon name="grid" :size="16" :stroke-width="1.8" />{{ $t('share.page.grid') }}
          </button>
          <button
            v-if="canGuide"
            type="button"
            class="share-bar-toggle"
            :aria-pressed="String(guides)"
            @click="guides = !guides"
          >
            <ShareIcon name="guides" :size="16" :stroke-width="2" />{{ $t('share.safeZones') }}
          </button>
          <span
            class="ml-1.5 whitespace-nowrap text-xs tabular-nums leading-4 text-muted-foreground"
            >{{ $t(`share.page.exportSize.${sticker ? 'sticker' : format}`) }}</span
          >
        </div>
        <ShareToast :toast="toast" @undo="runUndo" />
      </div>
      <p v-if="message" role="status" class="share-message">{{ message }}</p>
      <p v-else class="sr-only" role="status">
        {{ busy ? $t('share.actions.making') : showSkeleton ? $t('share.page.loading') : '' }}
      </p>
    </main>

    <ClientOnly>
      <!-- md: one column with Widgets | Settings tabs; lg+: both columns -->
      <template v-if="isMd">
        <div class="share-tabs share-dim-drag">
          <SegmentedControl
            v-model="tab"
            kind="tabs"
            full-width
            :options="tabOptions"
            :aria-label="$t('share.page.editLabel')"
          />
        </div>
        <section
          class="share-col share-col-left share-dim-drag"
          :class="tab === 'widgets' ? 'flex' : 'hidden lg:flex'"
          aria-labelledby="share-widgets-title"
        >
          <h2 id="share-widgets-title" class="share-col-head">{{ $t('share.page.widgets') }}</h2>
          <div
            class="tidy-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 pb-7 pt-[18px]"
          >
            <ShareWidgetsPanel v-bind="widgetsProps" v-on="widgetsEvents" />
          </div>
        </section>
        <section
          class="share-col share-col-right share-dim-drag"
          :class="tab === 'settings' ? 'flex' : 'hidden lg:flex'"
          aria-labelledby="share-settings-title"
        >
          <h2 id="share-settings-title" class="share-col-head">{{ $t('share.page.settings') }}</h2>
          <div
            class="tidy-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 pb-7 pt-[18px]"
          >
            <ShareSettingsPanel v-bind="settingsProps" v-on="settingsEvents" />
          </div>
        </section>
      </template>

      <!-- phones: the tools and the two actions, under the thumb -->
      <template v-else>
        <footer class="share-foot share-fade-drag">
          <div
            role="toolbar"
            :aria-label="$t('share.page.editLabel')"
            class="flex flex-none gap-0.5"
          >
            <button
              v-for="tl in tools"
              :key="tl"
              type="button"
              class="share-tool"
              aria-haspopup="dialog"
              :aria-expanded="String(sheet === tl)"
              @click="openSheet(tl)"
            >
              <ShareIcon :name="tl" :size="22" :stroke-width="1.8" /><span>{{
                $t(`share.page.${tl}`)
              }}</span>
            </button>
          </div>
          <button
            type="button"
            class="share-btn share-btn-secondary ml-auto size-12 flex-none p-0"
            :aria-label="labelFor(buttons.secondary)"
            :title="labelFor(buttons.secondary)"
            :disabled="!ready"
            @click="run(buttons.secondary)"
          >
            <ShareIcon :name="iconFor(buttons.secondary)" :size="20" :stroke-width="2" />
          </button>
          <button
            type="button"
            class="share-btn share-btn-primary h-12 min-w-0 flex-1 px-4"
            :disabled="!ready"
            @click="run(buttons.primary)"
          >
            <ShareIcon :name="iconFor(buttons.primary)" :size="18" :stroke-width="2" />{{
              labelFor(buttons.primary)
            }}
          </button>
        </footer>
        <ShareSheet
          ref="widgetsSheet"
          :open="sheet === 'widgets'"
          :title="$t('share.page.widgets')"
          :description="$t('share.widgets.hintPhone')"
          @close="sheet = ''"
          @escape="onSheetEscape"
        >
          <ShareWidgetsPanel v-bind="widgetsProps" v-on="widgetsEvents" />
        </ShareSheet>
        <ShareSheet
          ref="settingsSheet"
          :open="sheet === 'settings'"
          :title="$t('share.page.settings')"
          :description="$t('share.page.settingsDescription')"
          @close="sheet = ''"
          @escape="onSheetEscape"
        >
          <ShareSettingsPanel v-bind="settingsProps" v-on="settingsEvents" />
        </ShareSheet>
      </template>

      <!-- after sharing: what happened, and the next step for Instagram -->
      <template v-if="done">
        <div class="share-scrim" @click="done = ''" />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-done-title"
          class="share-done"
          @keydown.esc="done = ''"
        >
          <span
            aria-hidden="true"
            class="-mt-2 h-1 w-9 self-center rounded-sm bg-input md:hidden"
          />
          <div class="flex items-center gap-4">
            <div class="share-done-thumb" :style="{ width: `${thumbWidth}px` }">
              <ShareCard v-bind="cardProps" :pixel-width="thumbWidth" />
            </div>
            <div class="flex min-w-0 flex-col gap-1">
              <span
                class="inline-flex items-center gap-1 text-[13px] font-semibold leading-4 text-primary"
              >
                <ShareIcon name="check" :size="16" :stroke-width="2.4" />{{
                  $t(`share.done.${done}`)
                }}
              </span>
              <h3
                id="share-done-title"
                class="text-xl font-semibold leading-[26px] [text-wrap:balance]"
              >
                {{ doneText.title }}
              </h3>
              <span class="text-sm leading-5 text-muted-foreground [text-wrap:pretty]">{{
                doneText.body
              }}</span>
            </div>
          </div>
          <div v-if="done === 'shared'" class="flex flex-col gap-1 rounded-tile bg-muted p-3">
            <span class="text-xs font-medium leading-4 text-muted-foreground">{{
              $t('share.done.sentWith')
            }}</span>
            <span class="break-words text-sm leading-5">{{ text }}</span>
          </div>
          <div class="flex flex-wrap justify-end gap-2">
            <button
              ref="keepEditing"
              type="button"
              class="share-btn share-btn-secondary h-11 px-[18px]"
              @click="done = ''"
            >
              {{ $t('share.done.keepEditing') }}
            </button>
            <button
              type="button"
              class="share-btn share-btn-primary h-11 px-[22px]"
              @click="goBack"
            >
              {{ $t('share.done.close') }}
            </button>
          </div>
        </div>
      </template>

      <!-- the export: the same card at 1080 px with `edit` off, off-screen, captured to a PNG -->
      <div
        aria-hidden="true"
        inert
        class="pointer-events-none fixed left-[-20000px] top-0"
        style="width: 1080px"
      >
        <ShareCard
          ref="exportCard"
          v-bind="cardProps"
          :checker="false"
          :sky-image="skyImage"
          :pixel-width="1080"
        />
      </div>
    </ClientOnly>

    <!-- a tile on its way to the card -->
    <div
      v-if="chip"
      aria-hidden="true"
      class="share-chip-float"
      :style="{ left: `${chip.x}px`, top: `${chip.y}px` }"
    >
      <ShareIcon :name="chip.id" :size="16" :stroke-width="2" />{{ chip.name
      }}<span class="text-[11px] opacity-70">{{ chip.size }}</span>
    </div>

    <input
      ref="file"
      type="file"
      accept="image/*"
      tabindex="-1"
      aria-hidden="true"
      class="sr-only"
      @change="onFile"
    />
  </div>
</template>

<script>
import { getCurrentInstance, markRaw, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import { mapWritableState } from 'pinia'
import SegmentedControl from '@/components/common/SegmentedControl.vue'
import ShareCard from '@/components/share/ShareCard.vue'
import ShareIcon from '@/components/share/ShareIcon.vue'
import ShareSettingsPanel from '@/components/share/ShareSettingsPanel.vue'
import ShareSheet from '@/components/share/ShareSheet.vue'
import ShareToast from '@/components/share/ShareToast.vue'
import ShareWidgetsPanel from '@/components/share/ShareWidgetsPanel.vue'
import { Skeleton } from '@/components/ui/skeleton'
import useGridDrag from '@/composables/useGridDrag'
import useShareData from '@/composables/useShareData'
import { useWeatherSkeleton } from '@/composables/useSkeletonGate'
import { currentIntlTag } from '@/i18n'
import useShareStore from '@/stores/share'
import useTidesStore from '@/stores/tides'
import useWeatherStore from '@/stores/weather'
import { EXPORT_WIDTH, exportHeight, ORIGINS } from '@/utils/share/shareContent'
import {
  GRIDS,
  SIZE,
  addWidget,
  convert,
  gridKey,
  placeWithPush,
  removeWidget
} from '@/utils/share/shareGrid'
import { shareFileName, shareQuery, shareUrl, siteLabel } from '@/utils/share/shareLink'
import {
  canShareFiles,
  copyFile,
  downloadFile,
  shareButtons,
  shareFile,
  shareText
} from '@/utils/share/shareActions'
import { captureCard, paintSvg } from '@/utils/share/capture'
import { readPhotoTakenAt } from '@/utils/share/photoTime'
import { renderNow } from '@/utils/renderClock'

// the page draws its own top bar (Nuxt reads this macro from any <script> block of a page)
definePageMeta({ layout: false })

const RENDER_DELAY_MS = 250
const TOAST_MS = 5000
const HINT_MS = 3500
const FLASH_MS = 900
/** the moment → the page it was opened from (for the title) */
const FROM = Object.fromEntries(Object.entries(ORIGINS).map(([origin, moment]) => [moment, origin]))

export default {
  name: 'SharePage',
  components: {
    SegmentedControl,
    ShareCard,
    ShareIcon,
    ShareSettingsPanel,
    ShareSheet,
    ShareToast,
    ShareWidgetsPanel,
    Skeleton
  },
  setup() {
    const { t } = useI18n()
    useHead({
      title: () => `${t('share.page.headTitle')} · Tidy`,
      meta: [{ name: 'robots', content: 'noindex' }]
    })
    const nowMs = ref(renderNow())
    const photo = ref(null) // { url, name, size, taken }
    const useTaken = ref(false)
    const takenAt = shallowRef(null)
    const sky = shallowRef(null)
    const share = useShareData({ t, nowMs, takenAt, sky })
    // public runtime config (NUXT_PUBLIC_SITE_URL): the site the card links back to
    const siteOrigin =
      typeof useRuntimeConfig === 'function' ? useRuntimeConfig().public?.siteUrl || '' : ''
    // press, drag and drop on the card and from the tray; the page commits what it settles on
    const vm = getCurrentInstance()
    const dragger = useGridDrag({
      cardEl: () => vm.proxy.$refs.card?.$el || null,
      grid: () => vm.proxy.G,
      layout: () => vm.proxy.layout,
      onStart: (d) => vm.proxy.onDragStart(d),
      onDrop: (d) => vm.proxy.finishDrag(d)
    })
    return {
      drag: dragger.drag,
      dragger,
      // ≥ md picks the surfaces (columns or drawers) and the actions (download or share)
      isMd: useMediaQuery('(min-width: 768px)'),
      siteOrigin,
      nowMs,
      photo,
      useTaken,
      takenAt,
      sky,
      ...share,
      ...useWeatherSkeleton()
    }
  },
  data() {
    return {
      tab: 'widgets',
      sheet: '',
      tools: ['widgets', 'settings'],
      grid: false,
      guides: false,
      toast: null,
      flash: null,
      announce: '',
      canShare: false,
      // the export
      blob: null,
      blobKey: '',
      busy: false,
      skyImage: '',
      renderTimer: null,
      renderPromise: null,
      // outcome
      done: '',
      message: ''
    }
  },
  computed: {
    ...mapWritableState(useShareStore, ['moment', 'look', 'format', 'ink', 'link']),
    /** Location on the card: 'city' | 'region' | 'off' (`place` is the forecast's place) */
    placeMode() {
      return this.store.place
    },
    phone() {
      return !this.isMd
    },
    store() {
      return useShareStore()
    },
    key() {
      return gridKey(this.look, this.format)
    },
    G() {
      return GRIDS[this.key]
    },
    layout() {
      return this.store.layoutFor(this.key)
    },
    /** what the card shows: the layout, or the preview while something is in the air */
    cardLayout() {
      const d = this.drag
      if (d && d.from === 'card') return d.preview || this.layout
      if (d && d.over) return d.preview || [...this.layout, { id: d.id, x: d.cx, y: d.cy }]
      return this.layout
    },
    /** the lifted widget, the ghost and the trash for the card to draw */
    cardDrag() {
      const d = this.drag
      if (!d || (d.from === 'tray' && !d.over)) return null
      const card = d.from === 'card'
      return {
        id: d.id,
        left: d.left,
        top: d.top,
        trash: card && d.trash,
        showTrash: card,
        ghost: d.over && !d.trash ? { x: d.cx, y: d.cy, ok: d.ok } : null
      }
    },
    /** a tile picked up from the tray, before it reaches the card */
    chip() {
      const d = this.drag
      if (!d || d.from !== 'tray' || d.over) return null
      const [w, h] = SIZE[d.id]
      return { id: d.id, name: this.name(d.id), size: `${w}×${h}`, x: d.px, y: d.py }
    },
    pristine() {
      return !this.store.layouts[this.key]
    },
    sticker() {
      return this.look === 'sticker'
    },
    canGuide() {
      return this.format === 'story' && !this.sticker
    },
    ratio() {
      return this.G.hb / 360
    },
    title() {
      return this.$t(`share.title.${FROM[this.moment] || 'dashboard'}`)
    },
    tabOptions() {
      return ['widgets', 'settings'].map((value) => ({
        value,
        label: this.$t(`share.page.${value}`)
      }))
    },
    linkOrigin() {
      return this.siteOrigin || (typeof window !== 'undefined' ? window.location.origin : '')
    },
    site() {
      return siteLabel(this.linkOrigin)
    },
    url() {
      if (!this.link) return ''
      const query = shareQuery({
        place: this.place,
        precision: this.placeMode === 'off' ? null : this.placeMode,
        date: this.date,
        moment: this.moment
      })
      return shareUrl(this.linkOrigin, query)
    },
    placeLabel() {
      if (this.placeMode === 'off') return ''
      return this.placeMode === 'region'
        ? this.data.regionName || this.place?.country || ''
        : this.data.placeName
    },
    cardData() {
      return { ...this.data, placeName: this.placeLabel }
    },
    cardProps() {
      return {
        look: this.look,
        format: this.format,
        ink: this.ink,
        layout: this.layout,
        data: this.cardData,
        link: this.link,
        site: this.site,
        photo: this.look === 'photo' && this.photo ? this.photo.url : ''
      }
    },
    renderKey() {
      return JSON.stringify(this.cardProps)
    },
    ready() {
      return !this.showSkeleton && !!this.weather.current
    },
    weather() {
      return useWeatherStore()
    },
    buttons() {
      return shareButtons({ phone: this.phone, look: this.look, canShare: this.canShare })
    },
    deskButtons() {
      return shareButtons({ phone: false, look: this.look, canShare: this.canShare })
    },
    text() {
      // the place goes in the message only when it is on the card
      const onCard = this.layout.some((o) => o.id === 'place')
      return shareText({
        t: this.$t,
        moment: this.moment,
        placeName: onCard ? this.placeLabel : '',
        url: this.url
      })
    },
    fileName() {
      return shareFileName(this.placeLabel, this.date)
    },
    takenLabel() {
      const taken = this.photo?.taken
      if (taken == null) return ''
      const tz = this.weather.coords?.tzId || 'UTC'
      const day = new Intl.DateTimeFormat(currentIntlTag(), {
        timeZone: tz,
        weekday: 'short',
        day: 'numeric',
        month: 'short'
      }).format(taken)
      const time = new Intl.DateTimeFormat(currentIntlTag(), {
        timeZone: tz,
        hour: 'numeric',
        minute: '2-digit'
      }).format(taken)
      return `${day} · ${time}`
    },
    thumbWidth() {
      return this.sticker ? 120 : this.format === 'story' ? 72 : 104
    },
    doneText() {
      const t = this.$t
      if (this.done === 'shared')
        return {
          title: t('share.done.sharedTitle'),
          body: t(this.link ? 'share.done.sharedBody' : 'share.done.sharedBodyNoLink')
        }
      if (this.done === 'saved')
        return {
          title: t('share.done.savedTitle'),
          body: t(this.canGuide ? 'share.done.savedBodyStory' : 'share.done.savedBody')
        }
      return this.sticker
        ? { title: t('share.done.stickerCopiedTitle'), body: t('share.done.stickerCopiedBody') }
        : { title: t('share.done.copiedTitle'), body: t('share.done.copiedBody') }
    },
    widgetsProps() {
      return {
        layout: this.layout,
        moment: this.moment,
        pristine: this.pristine,
        placeOff: this.placeMode === 'off',
        phone: this.phone
      }
    },
    widgetsEvents() {
      return {
        moment: this.pickMoment,
        clear: this.clearCard,
        tile: this.pickTile,
        'tile-pointerdown': this.onTileDown
      }
    },
    settingsProps() {
      return {
        look: this.look,
        format: this.format,
        ink: this.ink,
        place: this.placeMode,
        link: this.link,
        photo: this.photo,
        takenLabel: this.takenLabel,
        useTaken: this.useTaken,
        hasWeather: this.hasWeather,
        thumbTemp: this.data.temp || '—',
        site: this.site
      }
    },
    settingsEvents() {
      return {
        'update:look': (look) => this.switchTo({ look }),
        'update:format': (format) => this.switchTo({ format }),
        'update:ink': (ink) => (this.ink = ink),
        'update:place': (place) => this.store.setPlace(place),
        'update:link': (link) => (this.link = link),
        'update:useTaken': (v) => (this.useTaken = v),
        'pick-photo': this.pickPhoto
      }
    }
  },
  watch: {
    renderKey() {
      this.scheduleRender()
    },
    'photo.taken'() {
      this.syncTaken()
    },
    useTaken() {
      this.syncTaken()
    },
    done(value) {
      if (value) this.$nextTick(() => this.$refs.keepEditing?.focus())
    },
    canGuide(can) {
      if (!can) this.guides = false
    },
    ready(ready) {
      if (ready) this.scheduleRender()
    }
  },
  created() {
    this.store.start(this.$route?.query?.m)
    // the photo lives as long as the page: coming back on the photo look without one shows the sky
    if (this.look === 'photo') this.look = 'sky'
  },
  mounted() {
    this.canShare = canShareFiles()
    this.nowMs = Date.now()
    this.clock = setInterval(() => (this.nowMs = Date.now()), 30000)
    if (this.weather.coords) useTidesStore().loadNearest(this.weather.coords)
    this.loadSky()
    // the card is ready when the page opens: render the PNG straight away, so Share works on the first tap
    if (this.ready) this.render()
  },
  beforeUnmount() {
    clearInterval(this.clock)
    clearTimeout(this.renderTimer)
    clearTimeout(this.toastTimer)
    clearTimeout(this.flashTimer)
    if (this.photo) URL.revokeObjectURL(this.photo.url)
  },
  methods: {
    async loadSky() {
      if (this.sky) return
      try {
        const [A, s] = await Promise.all([import('astronomy-engine'), import('@/utils/sky')])
        this.sky = markRaw({
          A,
          createSky: s.createSky,
          dayStart: s.dayStart,
          dayStartAt: s.dayStartAt,
          phaseKey: s.phaseKey
        })
      } catch {
        // golden hour stays empty and the sun and moon come from the forecast only
      }
    },
    goBack() {
      const router = this.$router
      if (!router) return
      // back to where Share was opened, or home when the page was opened directly
      if (typeof window !== 'undefined' && window.history.state?.back) router.back()
      else router.push('/')
    },
    name(id) {
      return this.$t(`share.widgets.names.${id}`)
    },

    /* ── toasts, flashes, announcements ── */
    showToast(text, undo = null, ms = TOAST_MS) {
      clearTimeout(this.toastTimer)
      this.undoFn = undo
      this.toast = { text, undo: !!undo, n: (this.toastN = (this.toastN || 0) + 1) }
      this.toastTimer = setTimeout(() => (this.toast = null), ms)
    },
    runUndo() {
      const fn = this.undoFn
      this.undoFn = null
      this.toast = null
      if (fn) fn()
    },
    say(text) {
      // the same words twice in a row still get read out
      this.announce = this.announce === text ? `${text}\u00a0` : text
    },
    pop(id, kind = 'pop') {
      clearTimeout(this.flashTimer)
      this.flash = { id, kind, n: (this.flashN = (this.flashN || 0) + 1) }
      this.flashTimer = setTimeout(() => (this.flash = null), FLASH_MS)
    },

    /* ── the layout ── */
    commit(next) {
      this.store.setLayout(this.key, next)
    },
    /** undo puts this size's layout back as it was (a preset stays a preset) */
    restorer(key = this.key) {
      const prev = this.store.layouts[key]
      return () => {
        const layouts = { ...this.store.layouts }
        if (prev) layouts[key] = prev
        else delete layouts[key]
        this.store.layouts = layouts
      }
    },
    remove(id, { viaKeys = false } = {}) {
      if (!this.layout.some((o) => o.id === id)) return
      const restore = this.restorer()
      const next = removeWidget(this.layout, id)
      this.commit(next)
      const name = this.name(id)
      this.showToast(this.$t('share.toast.removed', { name }), () => {
        restore()
        this.say(this.$t('share.toast.back', { name }))
      })
      this.say(this.$t('share.toast.removed', { name }))
      if (viaKeys && next.length) {
        const first = next.slice().sort((a, b) => a.y - b.y || a.x - b.x)[0]
        this.focusWidget(first.id)
      }
    },
    /**
     * A tile adds its widget (first free spot, bottom up) or, when ticked, takes it off. Phones
     * close the drawer first so the result shows on the card. Both have Undo in the toast.
     */
    pickTile(id) {
      if (this.dragger.clickSuppressed()) return
      if (id === 'place' && this.placeMode === 'off') return
      if (this.phone) this.closeSheet()
      if (this.layout.some((o) => o.id === id)) {
        this.remove(id)
        return
      }
      const name = this.name(id)
      const next = addWidget(this.layout, id, this.G)
      if (!next) {
        this.showToast(this.$t('share.toast.noRoom', { name }))
        this.say(this.$t('share.toast.noRoom', { name }))
        return
      }
      const restore = this.restorer()
      this.commit(next)
      this.pop(id)
      const c = next.at(-1)
      this.showToast(this.$t('share.toast.added', { name }), () => {
        restore()
        this.say(this.$t('share.toast.removed', { name }))
      })
      this.say(this.$t('share.announce.added', { name, col: c.x + 1, row: c.y + 1 }))
    },
    clearCard() {
      if (!this.layout.length) return
      const restore = this.restorer()
      this.commit([])
      this.showToast(this.$t('share.toast.cleared'), restore)
      this.say(this.$t('share.toast.cleared'))
    },
    /** a moment replaces every size's layout with its presets (Undo when anything was edited) */
    pickMoment(id) {
      const prev = { moment: this.moment, layouts: this.store.layouts }
      const edited = Object.values(prev.layouts).some(Boolean)
      this.moment = id
      this.store.layouts = {}
      if (edited) {
        this.showToast(
          this.$t('share.toast.startedOver', { moment: this.$t(`share.moments.${id}.name`) }),
          () => {
            this.moment = prev.moment
            this.store.layouts = prev.layouts
          }
        )
      }
    },
    /** a new size or look: its own layout, else the current one carried across, else its preset */
    switchTo(patch) {
      const from = this.key
      const to = gridKey(patch.look ?? this.look, patch.format ?? this.format)
      const layouts = this.store.layouts
      let dropped = []
      if (from !== to && !layouts[to] && layouts[from]) {
        const r = convert(layouts[from], GRIDS[from], GRIDS[to])
        this.store.setLayout(to, r.layout)
        dropped = r.dropped
      }
      if (patch.look) this.look = patch.look
      if (patch.format) this.format = patch.format
      if (dropped.length) {
        const names = dropped.map((d) => this.name(d)).join(', ')
        this.showToast(
          this.$t(dropped.length > 1 ? 'share.toast.droppedMany' : 'share.toast.dropped', { names })
        )
      }
    },

    /* ── the card: a tap only wiggles and says how to move it; nothing is selected ── */
    onWidgetClick(event, id) {
      if (this.dragger.clickSuppressed()) return
      // a keyboard "click" (Enter/Space) is handled in onWidgetKey
      if (event.detail === 0) return
      this.tapHint(id, false)
    },
    tapHint(id, keys) {
      this.pop(id, 'nudge')
      const hint = this.$t(keys ? 'share.toast.hintKeys' : 'share.toast.hintTap')
      this.showToast(hint, null, HINT_MS)
      this.say(`${this.name(id)}. ${this.$t('share.toast.hintKeys')}`)
      if (keys) this.focusWidget(id)
    },
    /** arrows move one cell with the push rules, Delete removes, Enter/Space says how */
    onWidgetKey(event, id) {
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
        event.key
      ]
      if (dir) {
        event.preventDefault()
        this.moveBy(id, dir[0], dir[1])
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        this.remove(id, { viaKeys: true })
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        this.tapHint(id, true)
      }
    },
    moveBy(id, dx, dy) {
      const it = this.layout.find((o) => o.id === id)
      if (!it) return
      const next = placeWithPush(this.layout, id, it.x + dx, it.y + dy, this.G, it)
      this.focusWidget(id)
      if (!next) {
        this.say(this.$t('share.announce.cantMove', { name: this.name(id) }))
        return
      }
      this.commit(next)
      this.say(
        this.$t('share.announce.moved', {
          name: this.name(id),
          col: it.x + dx + 1,
          row: it.y + dy + 1
        })
      )
    },
    onWidgetDown(event, id) {
      this.dragger.pressWidget(event, id)
    },
    onTileDown(event, id) {
      this.dragger.pressTile(event, id)
    },
    /** a drag began: a tile's drawer steps aside so the whole card is there to drop on */
    onDragStart(d) {
      this.toast = null
      if (d.from === 'tray' && this.phone) this.closeSheet()
    },
    finishDrag(d) {
      const name = this.name(d.id)
      if (d.from === 'card' && d.trash) {
        this.remove(d.id)
        return
      }
      if (d.over && d.ok) {
        const it = d.preview.find((o) => o.id === d.id)
        const restore = this.restorer()
        this.commit(d.preview)
        const where = { name, col: it.x + 1, row: it.y + 1 }
        if (d.from === 'tray') {
          this.pop(d.id)
          this.showToast(this.$t('share.toast.added', { name }), () => {
            restore()
            this.say(this.$t('share.toast.removed', { name }))
          })
          this.say(this.$t('share.announce.added', where))
        } else {
          this.say(this.$t('share.announce.moved', where))
        }
        return
      }
      if (d.over) this.say(this.$t('share.announce.noRoomThere', { name }))
    },
    /** Escape lets go of a drag first; only then does it close the drawer */
    onSheetEscape(event) {
      if (this.dragger.isPressing()) event.preventDefault()
    },
    focusWidget(id) {
      this.$nextTick(() =>
        this.$refs.cardWrap?.querySelector(`[data-wid="${id}"]`)?.focus({ preventScroll: true })
      )
    },

    /* ── phone drawers ── */
    openSheet(id) {
      this.sheet = this.sheet === id ? '' : id
    },
    closeSheet() {
      const ref =
        this.sheet === 'widgets'
          ? this.$refs.widgetsSheet
          : this.sheet === 'settings'
          ? this.$refs.settingsSheet
          : null
      if (ref) ref.requestClose()
      else this.sheet = ''
    },

    /* ── the photo: it stays on this device ── */
    pickPhoto() {
      this.$refs.file?.click()
    },
    async onFile(event) {
      const file = event.target.files?.[0]
      event.target.value = ''
      // cancelling the picker changes nothing
      if (!file) return
      if (this.photo) URL.revokeObjectURL(this.photo.url)
      this.photo = { url: URL.createObjectURL(file), name: file.name, size: file.size, taken: null }
      this.useTaken = false
      this.switchTo({ look: 'photo' })
      const current = this.photo
      const taken = await readPhotoTakenAt(file, this.weather.coords?.tzId || 'UTC')
      if (this.photo === current) this.photo = { ...current, taken }
    },
    syncTaken() {
      this.takenAt = this.useTaken && this.photo?.taken != null ? this.photo.taken : null
    },

    /* ── export ── */
    scheduleRender() {
      clearTimeout(this.renderTimer)
      this.renderTimer = setTimeout(() => this.render(), RENDER_DELAY_MS)
    },
    render() {
      const run = async () => {
        const key = this.renderKey
        this.busy = true
        try {
          await this.$nextTick()
          const card = this.$refs.exportCard
          if (!card || !this.ready) return null
          const height = this.sticker ? undefined : exportHeight(this.format)
          if (this.look === 'sky') {
            // paint the sky first: the DOM capture can drop SVG blur and grain
            this.skyImage = ''
            await this.$nextTick()
            const svg = card.skyElement()
            if (svg) this.skyImage = await paintSvg(svg, EXPORT_WIDTH, height)
            await this.$nextTick()
          }
          const blob = await captureCard(card.$el, { width: EXPORT_WIDTH, height })
          if (key !== this.renderKey) return null
          this.blob = blob
          this.blobKey = key
          this.message = ''
          return blob
        } catch (error) {
          console.error('Share card export failed:', error)
          if (key === this.renderKey) this.message = this.$t('share.actions.failed')
          return null
        } finally {
          this.busy = false
        }
      }
      this.renderPromise = (this.renderPromise || Promise.resolve()).then(run, run)
      return this.renderPromise
    },
    /** the PNG for what is on screen now */
    async currentBlob() {
      // a render that went stale mid-way (a setting changed) is redone, a few times at most
      for (let i = 0; i < 3; i++) {
        if (this.blob && this.blobKey === this.renderKey) return this.blob
        clearTimeout(this.renderTimer)
        await this.render()
      }
      return this.blob && this.blobKey === this.renderKey ? this.blob : null
    },

    /* ── actions ── */
    iconFor(action) {
      return {
        share: 'share',
        shareSticker: 'share',
        save: 'save',
        download: 'save',
        copy: 'copy'
      }[action]
    },
    labelFor(action, phone = this.phone) {
      if (action === 'copy')
        return this.$t(phone ? 'share.page.copySticker' : 'share.actions.copyImage')
      if (action === 'save') return this.$t('share.page.saveImage')
      return this.$t(`share.actions.${action}`)
    },
    async run(action) {
      if (!this.ready) return
      this.message = ''
      const blob = await this.currentBlob()
      if (!blob) {
        this.message = this.$t('share.actions.failed')
        return
      }
      const file = { blob, fileName: this.fileName, text: this.text }
      try {
        if (action === 'share' || action === 'shareSticker') {
          let outcome
          try {
            outcome = await shareFile(file)
          } catch {
            // the browser refused (no user activation left, or files not allowed): save instead
            outcome = downloadFile(file)
          }
          if (outcome !== 'cancelled') this.done = outcome
        } else if (action === 'copy') {
          this.done = await copyFile(file)
        } else {
          this.done = downloadFile(file)
        }
      } catch {
        this.message = this.$t(
          action === 'copy' ? 'share.actions.copyFailed' : 'share.actions.failed'
        )
      }
    }
  }
}
</script>

<style>
/* shared by the share page's panels */
.share-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid hsl(var(--border));
  background: hsl(var(--card));
  color: hsl(var(--foreground));
  font-weight: 500;
  white-space: nowrap;
  outline-color: hsl(var(--ring));
  outline-offset: 2px;
  transition: background-color 120ms linear, border-color 120ms linear;
}
.share-chip:hover:enabled {
  background: hsl(var(--foreground) / 0.04);
}
.share-chip[aria-pressed='true'] {
  border-color: hsl(var(--primary) / 0.45);
  background: hsl(var(--accent));
  color: hsl(var(--accent-foreground));
}

.share-small-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid hsl(var(--border));
  background: hsl(var(--card));
  font-size: 13px;
  font-weight: 500;
  outline-color: hsl(var(--ring));
}
.share-small-btn:hover {
  background: hsl(var(--foreground) / 0.04);
}

/* a pill track of radio buttons (size, ink, location) */
.share-seg {
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: hsl(var(--popover));
  box-shadow: inset 0 0 0 1px hsl(var(--input));
}
.share-seg-btn {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 10px;
  border-radius: 999px;
  color: hsl(var(--muted-foreground));
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  outline-color: hsl(var(--ring));
  outline-offset: 2px;
  transition: background-color 160ms, color 160ms;
}
.share-seg-btn:focus-visible {
  outline-style: solid;
  outline-width: 2px;
}
.share-seg-btn:hover {
  color: hsl(var(--foreground));
  background: hsl(var(--foreground) / 0.06);
}
.share-seg-btn[aria-checked='true'] {
  background: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
  font-weight: 600;
}

/* the switch track and knob; the row itself is the role="switch" button */
.share-switch {
  position: relative;
  flex: none;
  width: 40px;
  height: 24px;
  border-radius: 999px;
  background: hsl(var(--input));
  transition: background-color 160ms ease;
}
.share-switch::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  transition: transform 160ms ease;
}
.share-switch[data-on='true'] {
  background: hsl(var(--primary));
}
.share-switch[data-on='true']::after {
  transform: translateX(16px);
}

@media (prefers-reduced-motion: reduce) {
  .share-switch,
  .share-switch::after,
  .share-chip,
  .share-seg-btn {
    transition: none;
  }
}
</style>

<style scoped>
/* phones: top bar 56 · stage · bottom bar; md: the card and one 360 px tabbed column;
   lg+: widgets | card | settings */
.share-page {
  position: relative;
  display: grid;
  height: 100dvh;
  overflow: hidden;
  background: hsl(var(--background));
  color: hsl(var(--foreground));
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 56px minmax(0, 1fr) auto;
  grid-template-areas: 'top' 'stage' 'foot';
}
@media (min-width: 768px) {
  .share-page {
    grid-template-columns: minmax(0, 1fr) 360px;
    grid-template-rows: 64px auto minmax(0, 1fr);
    grid-template-areas: 'top top' 'stage tabs' 'stage panel';
  }
}
@media (min-width: 1024px) {
  .share-page {
    grid-template-columns: 296px minmax(0, 1fr) 312px;
    grid-template-rows: 64px minmax(0, 1fr);
    grid-template-areas: 'top top top' 'left stage right';
  }
}
@media (min-width: 1280px) {
  .share-page {
    grid-template-columns: 320px minmax(0, 1fr) 340px;
  }
}

.share-top {
  grid-area: top;
  z-index: 2;
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 4px;
  padding: 0 8px 0 4px;
  border-bottom: 1px solid hsl(var(--border));
  background: hsl(var(--background));
}
@media (min-width: 768px) {
  .share-top {
    gap: 12px;
    padding: 0 24px 0 12px;
  }
}
.share-back {
  display: inline-flex;
  flex: none;
  min-width: 44px;
  height: 44px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 500;
  outline-color: hsl(var(--ring));
}
.share-back:hover {
  background: hsl(var(--foreground) / 0.06);
}
@media (min-width: 768px) {
  .share-back {
    height: 40px;
    padding: 0 14px 0 10px;
  }
}
.share-icon-toggle {
  display: flex;
  width: 40px;
  height: 40px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  outline-color: hsl(var(--ring));
}
.share-icon-toggle[aria-pressed='true'] {
  background: hsl(var(--accent));
  color: hsl(var(--accent-foreground));
}

/* the stage: a size container with no padding, so 100cqw / 100cqh are the room the card has */
.share-stage {
  grid-area: stage;
  position: relative;
  container-type: size;
  display: flex;
  min-width: 0;
  min-height: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: hsl(var(--muted) / 0.55);
}
@media (min-width: 768px) {
  .share-stage {
    padding-top: 12px;
    background: radial-gradient(
      110% 80% at 50% 38%,
      hsl(var(--surface-raised, var(--card))),
      hsl(var(--muted))
    );
  }
}
.share-card-col {
  position: relative;
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
}
/* phones: the screen minus 16 px gutters, or as tall as fits (358 × 636 on 390 × 844);
   a drawer opens over it and never resizes it */
.share-card-wrap {
  position: relative;
  flex: none;
  width: min(100cqw - 32px, (100cqh - 24px) / var(--ratio));
  overflow: hidden;
  border-radius: max(12px, 4cqw);
  line-height: 0;
  box-shadow: 0 1px 2px hsl(220 30% 10% / 0.12), 0 16px 40px hsl(220 30% 10% / 0.24);
  touch-action: none;
  transition: width 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
/* md+: the card's height follows the window, with the Grid / Safe zones bar under it */
@media (min-width: 768px) {
  .share-card-wrap {
    width: min(100cqw - 64px, (100cqh - 28px - 48px - 16px) / var(--ratio), 620px);
    border-radius: 16px;
  }
}
.share-bar-toggle {
  display: inline-flex;
  height: 32px;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid hsl(var(--border));
  background: hsl(var(--card));
  color: hsl(var(--muted-foreground));
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  outline-color: hsl(var(--ring));
  outline-offset: 2px;
}
.share-bar-toggle[aria-pressed='true'] {
  border-color: hsl(var(--primary) / 0.45);
  background: hsl(var(--accent));
  color: hsl(var(--accent-foreground));
}

.share-tabs {
  grid-area: tabs;
  display: flex;
  align-items: center;
  padding: 12px 20px;
  border-bottom: 1px solid hsl(var(--border));
  border-left: 1px solid hsl(var(--border));
  background: hsl(var(--background));
}
@media (min-width: 1024px) {
  .share-tabs {
    display: none;
  }
}
.share-col {
  grid-area: panel;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  border-left: 1px solid hsl(var(--border));
  background: hsl(var(--background));
}
.share-col-head {
  display: none;
}
@media (min-width: 1024px) {
  .share-col-left {
    grid-area: left;
    border-left: 0;
    border-right: 1px solid hsl(var(--border));
  }
  .share-col-right {
    grid-area: right;
  }
  .share-col-head {
    display: flex;
    height: 56px;
    flex: none;
    align-items: center;
    padding: 0 20px;
    border-bottom: 1px solid hsl(var(--border));
    font-size: 16px;
    font-weight: 600;
    line-height: 22px;
  }
}

.share-foot {
  grid-area: foot;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px calc(12px + env(safe-area-inset-bottom)) 8px;
  border-top: 1px solid hsl(var(--border));
  background: hsl(var(--background));
}
.share-tool {
  display: flex;
  width: 64px;
  height: 52px;
  flex: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border-radius: 14px;
  font-size: 11px;
  font-weight: 600;
  line-height: 14px;
  outline-color: hsl(var(--ring));
}
.share-tool[aria-expanded='true'] {
  background: hsl(var(--accent));
  color: hsl(var(--accent-foreground));
}

.share-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  white-space: nowrap;
  border-radius: 999px;
  font-size: 15px;
  font-weight: 600;
  outline-color: hsl(var(--ring));
  outline-offset: 2px;
}
.share-btn:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
.share-btn-secondary {
  background: hsl(var(--secondary));
  color: hsl(var(--secondary-foreground));
}
.share-btn-secondary:hover:enabled {
  background: hsl(var(--secondary) / 0.7);
}
.share-btn-primary {
  background: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
  box-shadow: 0 1px 2px hsl(220 30% 10% / 0.15);
}
.share-btn-primary:hover:enabled {
  filter: brightness(1.06);
}

/* while a widget is in the air: phone chrome fades to 28% and ignores input; md+ dims to 50% */
.share-fade-drag,
.share-dim-drag {
  transition: opacity 160ms ease;
}
.is-dragging .share-fade-drag {
  opacity: 0.28;
  pointer-events: none;
}
.is-dragging .share-dim-drag {
  opacity: 0.5;
}

.share-chip-float {
  position: fixed;
  z-index: 70;
  display: flex;
  height: 36px;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  border-radius: 999px;
  background: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  box-shadow: 0 10px 24px hsl(220 30% 6% / 0.35);
  pointer-events: none;
  transform: translate(-50%, -130%);
}

.share-message {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 12px;
  z-index: 8;
  margin: 0 auto;
  max-width: 420px;
  padding: 8px 12px;
  border-radius: 12px;
  background: hsl(var(--popover));
  color: hsl(var(--popover-foreground));
  box-shadow: 0 4px 16px hsl(220 30% 10% / 0.18);
  font-size: 13px;
  line-height: 18px;
}

.share-scrim {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: hsl(220 30% 6% / 0.45);
  animation: share-fade 160ms ease-out;
}
.share-done {
  position: fixed;
  z-index: 61;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px 20px calc(20px + env(safe-area-inset-bottom));
  border-radius: 28px 28px 0 0;
  background: hsl(var(--popover));
  color: hsl(var(--popover-foreground));
  box-shadow: 0 -8px 32px hsl(220 30% 10% / 0.25);
  animation: share-up 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
@media (min-width: 768px) {
  .share-done {
    left: 50%;
    top: 50%;
    right: auto;
    bottom: auto;
    width: 440px;
    max-width: calc(100% - 48px);
    padding: 24px;
    border-radius: 20px;
    transform: translate(-50%, -50%);
    box-shadow: 0 24px 64px hsl(220 30% 10% / 0.35);
    animation: share-fade 180ms ease-out;
  }
}
.share-done-thumb {
  flex: none;
  overflow: hidden;
  border-radius: 8px;
  line-height: 0;
  box-shadow: 0 6px 18px hsl(220 30% 10% / 0.28);
  transform-origin: 50% 60%;
  animation: share-card-tilt 420ms cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}

@keyframes share-fade {
  from {
    opacity: 0;
  }
}
@keyframes share-up {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
}
@keyframes share-card-tilt {
  0% {
    transform: scale(1) rotate(0);
  }
  45% {
    transform: scale(0.94) rotate(-2deg);
  }
  100% {
    transform: scale(1) rotate(-3deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .share-card-wrap,
  .share-fade-drag,
  .share-dim-drag {
    transition: none;
  }
  .share-scrim,
  .share-done,
  .share-done-thumb {
    animation: none;
  }
}
</style>
