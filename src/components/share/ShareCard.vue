<template>
  <div class="share-card-box" :style="boxStyle">
    <!-- design/TidyShareCard: drawn in a 360-unit space. The outer box is a size container and
         every length is calc(var(--u) * n) with --u = 100cqw / 360, so the card renders at any
         width the parent gives it (preview) or at 1080 (export) without measuring anything.
         Widgets sit on an invisible 4-column grid (utils/share/shareGrid). With `edit` on the
         card is the editor's canvas; off, it is the clean exported image. -->
    <div
      :role="edit ? 'group' : 'img'"
      :aria-label="ariaLabel"
      class="share-card relative h-full overflow-hidden"
      :style="rootStyle"
    >
      <template v-if="look === 'sky'">
        <img v-if="skyImage" :src="skyImage" alt="" class="absolute inset-0 block h-full w-full" />
        <ShareSky
          v-else
          ref="sky"
          :pal="pal"
          :hb="hb"
          :moon="data.moon || undefined"
          :pixel-width="pixelWidth"
          :sun="sun"
          :blocked="blocked"
          :glide="edit"
        />
      </template>
      <template v-else-if="look === 'photo'">
        <img
          v-if="photo"
          :src="photo"
          alt=""
          class="absolute inset-0 block h-full w-full object-cover"
        />
        <div
          v-else
          aria-hidden="true"
          class="absolute inset-0"
          :style="{ background: 'linear-gradient(160deg, #2B3446, #151A24)' }"
        />
      </template>

      <!-- a soft shade so white text reads on any sky or photo; no boxes anywhere -->
      <template v-if="!sticker">
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 top-0 h-[38%]"
          :style="{ background: shade.top }"
        />
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 bottom-0 h-[60%]"
          :style="{ background: shade.bottom }"
        />
      </template>

      <!-- edit chrome (the editor only, never exported): the grid and the empty state -->
      <div
        v-if="showGrid"
        aria-hidden="true"
        class="share-fade pointer-events-none absolute inset-0"
      >
        <span v-for="c in cells" :key="c.key" class="absolute box-border" :style="c.style" />
      </div>
      <div
        v-if="showEmpty"
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 flex flex-col items-center text-center"
        :style="emptyStyle"
      >
        <svg
          viewBox="0 0 24 24"
          width="28"
          height="28"
          class="mb-1 opacity-90"
          v-bind="strokeIcon"
          stroke-width="1.6"
        >
          <path d="M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M17 14v6 M14 17h6" />
        </svg>
        <span class="text-[15px] font-semibold leading-5">{{ $t('share.card.emptyTitle') }}</span>
        <span class="text-[13px] leading-[18px]" :style="{ color: inkSoft }">{{
          $t('share.card.emptyBody')
        }}</span>
      </div>

      <!-- while dragging: where it will land (white), or no room (red) -->
      <span v-if="ghostStyle" aria-hidden="true" class="pointer-events-none absolute box-border" :style="ghostStyle" />

      <!-- the widgets, each on its cells -->
      <div class="absolute inset-0" :style="layerStyle">
        <div
          v-for="w in widgets"
          :key="w.id"
          :data-wid="w.id"
          :role="edit ? 'button' : undefined"
          :tabindex="edit ? 0 : undefined"
          :aria-label="edit ? w.label : undefined"
          :aria-describedby="edit ? hintId : undefined"
          :aria-hidden="edit ? undefined : 'true'"
          class="share-w"
          :class="{ 'share-w-edit': edit, 'share-w-ink': darkInk, 'share-w-lift': w.lifted }"
          :style="w.box"
          @pointerdown="edit && $emit('widget-pointerdown', $event, w.id)"
          @keydown="edit && $emit('widget-keydown', $event, w.id)"
          @click="edit && $emit('widget-click', $event, w.id)"
        >
          <span v-if="w.empty" :style="{ ...valueBase(w.align), opacity: 0.5 }">—</span>

          <!-- high & low: two short lines -->
          <div
            v-else-if="w.id === 'hilo'"
            class="flex flex-col"
            :style="{ gap: u(2), alignItems: flexAlign(w.align) }"
          >
            <span v-for="ln in w.lines" :key="ln.key" class="flex items-center" :style="ln.style">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                v-bind="strokeIcon"
                stroke-width="2.6"
                :style="ln.icon"
              >
                <path :d="ln.d" /></svg
              >{{ ln.text }}
            </span>
          </div>

          <!-- moon: the phase alone, no words -->
          <svg
            v-else-if="w.id === 'moon'"
            viewBox="-20 -20 40 40"
            aria-hidden="true"
            class="flex-none"
            :style="{
              width: u(S.moon),
              height: u(S.moon),
              filter: darkInk ? 'none' : `drop-shadow(0 0 ${u(6)} rgba(255,255,255,0.25))`
            }"
          >
            <circle r="17" :fill="tint(darkInk ? 0.08 : 0.12)" />
            <path :d="w.moonPath" :fill="darkInk ? '#3B4352' : '#F6F2E6'" />
            <circle r="17" fill="none" :stroke="tint(darkInk ? 0.45 : 0.6)" stroke-width="1" />
          </svg>

          <!-- sun: the dashboard's day curve in miniature, sunrise and sunset under its ends -->
          <template v-else-if="w.id === 'sun'">
            <div
              aria-hidden="true"
              class="relative w-full"
              :style="{ maxWidth: u(152), height: u(S.arcH) }"
            >
              <svg
                viewBox="0 0 100 40"
                preserveAspectRatio="none"
                class="absolute inset-0 h-full w-full overflow-visible"
              >
                <defs>
                  <linearGradient
                    :id="`${uid}fade`"
                    gradientUnits="userSpaceOnUse"
                    x1="0"
                    y1="0"
                    x2="100"
                    y2="0"
                  >
                    <stop offset="0" :stop-color="inkColor" stop-opacity="0" />
                    <stop
                      offset="0.12"
                      :stop-color="inkColor"
                      :stop-opacity="darkInk ? 0.4 : 0.5"
                    />
                    <stop
                      offset="0.88"
                      :stop-color="inkColor"
                      :stop-opacity="darkInk ? 0.4 : 0.5"
                    />
                    <stop offset="1" :stop-color="inkColor" stop-opacity="0" />
                  </linearGradient>
                </defs>
                <path
                  :d="w.arc.full"
                  fill="none"
                  :stroke="`url(#${uid}fade)`"
                  vector-effect="non-scaling-stroke"
                  stroke-linecap="round"
                  :style="{ strokeWidth: u(1.4), strokeDasharray: `${u(2.5)} ${u(3)}` }"
                />
                <path
                  :d="w.arc.lit"
                  fill="none"
                  :stroke="sunColor"
                  vector-effect="non-scaling-stroke"
                  stroke-linecap="round"
                  :style="{ strokeWidth: u(2.6), filter: iconShadow }"
                />
              </svg>
              <span
                v-if="w.arc.up"
                class="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                :style="{
                  left: `${w.arc.dot.x}%`,
                  top: `${w.arc.dot.y}%`,
                  width: u(28),
                  height: u(28),
                  background: `radial-gradient(${sunColor}aa, ${sunColor}00 68%)`
                }"
              />
              <span
                class="absolute box-border -translate-x-1/2 -translate-y-1/2 rounded-full"
                :style="{
                  left: `${w.arc.dot.x}%`,
                  top: `${w.arc.dot.y}%`,
                  width: u(11),
                  height: u(11),
                  border: `${u(2)} solid ${darkInk ? '#ffffff' : 'rgba(255,255,255,0.95)'}`,
                  background: w.arc.up ? sunColor : tint(0.5),
                  boxShadow: `0 ${u(1)} ${u(3)} rgba(0,0,0,0.3)`
                }"
              />
            </div>
            <div
              aria-hidden="true"
              class="relative w-full"
              :style="{ maxWidth: u(152), height: u(S.small * 1.25), marginTop: u(-2) }"
            >
              <span :style="arcLabel(w.arc.riseX)">{{ data.sunrise }}</span>
              <span :style="arcLabel(w.arc.setX)">{{ data.sunset }}</span>
            </div>
          </template>

          <template v-else>
            <div class="flex min-w-0 max-w-full items-center" :style="w.row">
              <!-- wind: the basic card's arrow, pointing where the wind blows to -->
              <svg
                v-if="w.id === 'wind'"
                viewBox="0 0 24 24"
                aria-hidden="true"
                class="flex-none"
                :style="{
                  width: u(S.glyph - 3),
                  height: u(S.glyph - 3),
                  transform: `rotate(${(w.degree + 180) % 360}deg)`,
                  filter: iconShadow,
                  margin: `0 ${u(1)}`
                }"
              >
                <path d="M12 3 L19 21 L12 16.5 L5 21 Z" :fill="inkColor" />
              </svg>
              <span
                v-else-if="w.badge"
                aria-hidden="true"
                class="inline-flex flex-none items-center justify-center"
                :style="badgeStyle"
                >{{ w.badge }}</span
              >
              <div v-else-if="w.id === 'wear'" class="flex-none" :style="w.figStyle">
                <WearFigure :outfit="w.outfit" :figure="w.figure" :shadow="false" />
              </div>
              <svg
                v-else-if="w.icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
                class="flex-none"
                :style="w.glyph"
                v-bind="strokeIcon"
              >
                <path :d="w.icon" />
              </svg>
              <span v-if="w.value" :style="w.valStyle"
                >{{ w.value }}<span v-if="w.unit" :style="w.unitStyle">{{ w.unit }}</span></span
              >
              <svg
                v-if="w.id === 'tide'"
                viewBox="0 0 24 24"
                aria-hidden="true"
                class="flex-none"
                :style="{
                  ...w.glyph,
                  width: u(S.glyph - 2),
                  height: u(S.glyph - 2),
                  marginLeft: u(-1)
                }"
                v-bind="strokeIcon"
                stroke-width="2.4"
              >
                <path :d="w.rising ? ARROW_UP : ARROW_DOWN" />
              </svg>
            </div>

            <!-- the scale from the detail modal: segments with small gaps and a ringed marker -->
            <div
              v-if="w.scale"
              aria-hidden="true"
              class="relative flex w-full items-center"
              :style="{ maxWidth: u(150), height: u(S.scaleH + 6), marginTop: u(5) }"
            >
              <div class="flex w-full overflow-hidden" :style="trackStyle">
                <span
                  v-for="(seg, i) in w.scale.segments"
                  :key="i"
                  class="h-full"
                  :style="{ flex: `${seg.flex} 1 0`, background: seg.color }"
                />
              </div>
              <span
                class="absolute top-1/2 box-border -translate-x-1/2 -translate-y-1/2 rounded-full"
                :style="{
                  left: `${w.scale.marker.left}%`,
                  width: u(S.scaleH + 7),
                  height: u(S.scaleH + 7),
                  border: `${u(2.6)} solid #ffffff`,
                  background: w.scale.marker.color,
                  boxShadow: `0 0 0 ${u(0.75)} rgba(0,0,0,0.3), 0 ${u(1)} ${u(3)} rgba(0,0,0,0.3)`
                }"
              />
            </div>
          </template>
        </div>
      </div>

      <span v-if="edit" :id="hintId" class="sr-only">{{ $t('share.card.editHint') }}</span>

      <!-- the TIDY line never moves and is not a widget: it is what brings people back -->
      <div
        class="pointer-events-none absolute flex items-center justify-between"
        :style="footStyle"
      >
        <span :style="markStyle">TIDY</span>
        <span v-if="link && site" :style="urlStyle">{{ site }}</span>
      </div>

      <!-- drop here to remove, like a story sticker -->
      <div v-if="liveDrag && liveDrag.showTrash" aria-hidden="true" class="share-trash" :class="{ 'is-over': liveDrag.trash }">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path :d="TRASH" />
        </svg>
      </div>

      <!-- Instagram's story overlays: drawn in the editor only, never exported -->
      <template v-if="guides && format === 'story' && !sticker">
        <div
          aria-hidden="true"
          class="share-guide top-0 items-end border-b"
          :style="{ height: `${(180 / 1920) * 100}%` }"
        >
          <span class="share-guide-label">{{ $t('share.card.profileRow') }}</span>
        </div>
        <div
          aria-hidden="true"
          class="share-guide bottom-0 items-start border-t"
          :style="{ height: `${(200 / 1920) * 100}%` }"
        >
          <span class="share-guide-label">{{ $t('share.card.replyBar') }}</span>
        </div>
      </template>
    </div>
  </div>
</template>

<script>
import ShareSky from '@/components/share/ShareSky.vue'
import WearFigure from '@/components/wear/WearFigure.vue'
import { SHARE_ICONS, CONDITION_GLYPHS } from '@/components/share/icons'
import { skyPalette, hexAlpha, conditionKind } from '@/utils/share/skyPalette'
import {
  GRIDS,
  SIZE,
  alignFor,
  cellRect,
  gridKey,
  inWidget,
  normalize,
  occupied,
  stickerRows,
  sunSpot
} from '@/utils/share/shareGrid'
import { aqiScale, uvScale, visibilityScale } from '@/utils/share/scales'
import { sunArc } from '@/utils/share/sunArc'
import { moonGlyphPath } from '@/utils/share/moonGlyph'

const TRASH = SHARE_ICONS.trash
const ARROW_UP = 'M12 19V5 M5.5 11.5 12 5l6.5 6.5'
const ARROW_DOWN = 'M12 5v14 M18.5 12.5 12 19l-6.5-6.5'

// one set of sizes in card units: cells are about the same size in every format
const S = {
  place: 15.5,
  date: 12.5,
  summary: 20,
  summaryLong: 15.5,
  val: 21,
  unit: 12,
  glyph: 19,
  cond: 40,
  scaleH: 6,
  moon: 34,
  arcH: 30,
  small: 11,
  hilo: 15,
  wear: 14.5
}

const FONT = "'Roboto Flex', 'Noto Sans Bengali', system-ui, -apple-system, 'Segoe UI', sans-serif"
let uid = 0

export default {
  name: 'ShareCard',
  components: { ShareSky, WearFigure },
  props: {
    look: { type: String, default: 'sky' },
    format: { type: String, default: 'story' },
    /** the sticker's text colour: 'white' | 'dark' */
    ink: { type: String, default: 'white' },
    /** the widgets, [{ id, x, y }] in cells (utils/share/shareGrid) */
    layout: { type: Array, required: true },
    /** what the card says, formatted (composables/useShareData) */
    data: { type: Object, required: true },
    link: { type: Boolean, default: true },
    /** the site as printed, e.g. "tidy.example" */
    site: { type: String, default: '' },
    /** object URL of the person's photo */
    photo: { type: String, default: '' },
    /** a painted sky (PNG data URL) to draw instead of the SVG, for the export */
    skyImage: { type: String, default: '' },
    guides: { type: Boolean, default: false },
    /** the sticker's checkerboard (preview only; the export is transparent) */
    checker: { type: Boolean, default: true },
    /** pixels the card is drawn at, for the grain */
    pixelWidth: { type: Number, default: 360 },
    /** the editor's canvas: focusable widgets, grid, animations */
    edit: { type: Boolean, default: false },
    /** show the grid while not dragging (the Grid view toggle) */
    grid: { type: Boolean, default: false },
    /** { id, n, kind: 'pop' | 'nudge' }: a widget that just arrived pops, a tapped one wiggles */
    flash: { type: Object, default: null },
    /** a live drag: { id, left, top, trash?, showTrash?, ghost?: { x, y, ok } } in card units */
    drag: { type: Object, default: null }
  },
  emits: ['widget-pointerdown', 'widget-keydown', 'widget-click'],
  data() {
    uid += 1
    return { uid: `tidy-card${uid}-`, hintId: `tidy-card${uid}-hint`, S, ARROW_UP, ARROW_DOWN, TRASH }
  },
  computed: {
    sticker() {
      return this.look === 'sticker'
    },
    G() {
      return GRIDS[gridKey(this.look, this.format)] || GRIDS.story
    },
    liveDrag() {
      const d = this.edit && this.drag
      return d && this.layout.some((o) => o.id === d.id) ? d : null
    },
    lay() {
      return normalize(this.layout, this.G, this.liveDrag ? this.liveDrag.id : null)
    },
    /** a sticker is cropped to the rows it uses; the editor shows its whole canvas */
    crop() {
      if (this.sticker && !this.edit && this.lay.length) return stickerRows(this.lay, this.G)
      return { off: 0, rows: this.G.rows }
    },
    hb() {
      const G = this.G
      if (!this.sticker) return G.hb
      return Math.round(G.y0 + this.crop.rows * G.ch + 8 + 18 + 16)
    },
    occ() {
      return occupied(this.lay, this.liveDrag ? this.liveDrag.id : null)
    },
    sun() {
      const s = sunSpot(this.lay, this.G, !!this.pal.low, this.liveDrag ? this.liveDrag.id : null)
      return { x: s.x, y: s.y }
    },
    blocked() {
      const occ = this.occ
      const G = this.G
      return (x, y) => inWidget(occ, G, x, y)
    },
    darkInk() {
      return this.sticker && this.ink === 'dark'
    },
    inkColor() {
      return this.darkInk ? '#111827' : '#ffffff'
    },
    inkSoft() {
      return this.darkInk ? 'rgba(17,24,39,0.7)' : 'rgba(255,255,255,0.82)'
    },
    iconShadow() {
      if (this.darkInk) return 'none'
      const s = this.sticker
      return `drop-shadow(0 ${this.u(1)} ${this.u(s ? 3 : 1.5)} rgba(0,0,0,${s ? 0.45 : 0.28}))`
    },
    sunColor() {
      return this.darkInk ? '#E08A1E' : '#FFD27A'
    },
    pal() {
      const d = this.data
      return skyPalette({ code: d.code, now: d.nowMin, rise: d.rise, set: d.set })
    },
    shade() {
      if (this.look === 'photo') {
        return {
          top: 'linear-gradient(180deg, rgba(0,0,0,0.42), rgba(0,0,0,0))',
          bottom: 'linear-gradient(0deg, rgba(0,0,0,0.55), rgba(0,0,0,0) 92%)'
        }
      }
      const s = this.pal.shade
      return {
        top: `linear-gradient(180deg, ${hexAlpha(s, 0.22)}, ${hexAlpha(s, 0)})`,
        bottom: `linear-gradient(0deg, ${hexAlpha(s, 0.62)}, ${hexAlpha(s, 0)} 92%)`
      }
    },
    widgets() {
      const out = []
      for (const it of this.lay) {
        const item = this.itemFor(it)
        // a widget with nothing to show (the weather for an old photo) leaves its cells empty
        // in the export; the editor keeps a dash so it can still be moved or removed
        if (!item && !this.edit) continue
        const w = item || { id: it.id, empty: true, spoken: this.$t('share.card.unavailable') }
        w.align = alignFor(it, this.G)
        w.lifted = !!this.liveDrag && this.liveDrag.id === it.id
        w.box = this.boxFor(it, w.align)
        const [cw, ch] = SIZE[it.id]
        w.label = this.$t('share.widgets.label', {
          name: this.$t(`share.widgets.names.${it.id}`),
          what: w.spoken,
          w: cw,
          h: ch,
          col: it.x + 1,
          row: it.y + 1
        })
        out.push(w)
      }
      return out
    },
    ariaLabel() {
      if (this.edit) return this.$t('share.card.editAria')
      const ordered = this.lay
        .slice()
        .sort((a, b) => a.y - b.y || a.x - b.x)
        .map((it) => this.widgets.find((w) => w.id === it.id))
        .filter((w) => w && !w.empty)
        .map((w) => w.spoken)
      return [this.$t('share.card.aria'), ...ordered].filter(Boolean).join('. ')
    },
    showGrid() {
      return this.edit && (this.grid || !!this.liveDrag)
    },
    showEmpty() {
      return this.edit && !this.lay.length && !this.liveDrag
    },
    ghostStyle() {
      const d = this.liveDrag
      const g = d && d.ghost
      if (!g) return null
      const r = cellRect(this.G, { id: d.id, x: g.x, y: g.y })
      return {
        left: this.u(r.l + 1),
        top: this.u(r.t + 1),
        width: this.u(r.w - 2),
        height: this.u(r.h - 2),
        borderRadius: this.u(10),
        transition: 'left 90ms ease, top 90ms ease',
        background: g.ok ? (this.darkInk ? 'rgba(17,24,39,0.08)' : 'rgba(255,255,255,0.18)') : 'rgba(220,38,38,0.3)',
        border: g.ok
          ? `1.5px dashed ${this.darkInk ? 'rgba(17,24,39,0.6)' : 'rgba(255,255,255,0.92)'}`
          : '2px solid rgba(252,165,165,0.98)'
      }
    },
    cells() {
      const G = this.G
      const stroke = this.darkInk ? 'rgba(17,24,39,0.26)' : 'rgba(255,255,255,0.3)'
      const fill = this.darkInk ? 'rgba(17,24,39,0.03)' : 'rgba(255,255,255,0.035)'
      const out = []
      for (let r = 0; r < G.rows; r++) {
        for (let c = 0; c < G.cols; c++) {
          const q = cellRect(G, { id: 'wind', x: c, y: r })
          out.push({
            key: `${c},${r}`,
            style: {
              left: this.u(q.l + 3),
              top: this.u(q.t + 3),
              width: this.u(q.w - 6),
              height: this.u(q.h - 6),
              borderRadius: this.u(9),
              border: `1px dashed ${stroke}`,
              background: fill
            }
          })
        }
      }
      return out
    },

    /* ── styles ── */
    boxStyle() {
      return {
        containerType: 'inline-size',
        width: '100%',
        aspectRatio: `360 / ${this.hb}`,
        lineHeight: 'normal'
      }
    },
    rootStyle() {
      const base = {
        '--u': 'calc(100cqw / 360)',
        width: '100%',
        isolation: 'isolate',
        fontFamily: FONT,
        WebkitFontSmoothing: 'antialiased',
        color: this.inkColor
      }
      if (this.sticker) {
        let background = 'transparent'
        if (this.checker)
          background = this.darkInk
            ? 'repeating-conic-gradient(#E3E6EB 0% 25%, #F6F7F9 0% 50%) 50% / 16px 16px'
            : 'repeating-conic-gradient(#3A404B 0% 25%, #2B3039 0% 50%) 50% / 16px 16px'
        return { ...base, background }
      }
      return { ...base, background: this.look === 'sky' ? this.pal.a : '#151A24' }
    },
    layerStyle() {
      return {
        color: this.inkColor,
        textShadow: this.darkInk
          ? 'none'
          : `0 ${this.u(1)} ${this.u(this.sticker ? 6 : 3)} rgba(0,0,0,${
              this.sticker ? 0.42 : 0.26
            })`
      }
    },
    emptyStyle() {
      return {
        top: '38%',
        gap: '4px',
        color: this.inkColor,
        textShadow: this.darkInk ? 'none' : '0 1px 3px rgba(0,0,0,0.3)'
      }
    },
    strokeIcon() {
      return {
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 1.9,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }
    },
    glyphStyle() {
      return {
        width: this.u(S.glyph),
        height: this.u(S.glyph),
        flex: 'none',
        color: this.inkColor,
        filter: this.iconShadow
      }
    },
    unitStyle() {
      return {
        fontSize: this.u(S.unit),
        fontWeight: 400,
        letterSpacing: 0,
        color: this.inkSoft,
        marginLeft: this.u(3)
      }
    },
    badgeStyle() {
      const g = S.glyph - 1
      return {
        height: this.u(g),
        minWidth: this.u(g),
        padding: `0 ${this.u(3.5)}`,
        boxSizing: 'border-box',
        borderRadius: this.u(5),
        border: `${this.u(1.6)} solid ${this.inkColor}`,
        fontSize: this.u(8.5),
        fontWeight: 750,
        letterSpacing: '0.02em',
        lineHeight: 1,
        color: this.inkColor,
        textShadow: 'none',
        filter: this.iconShadow
      }
    },
    trackStyle() {
      return {
        gap: this.u(1.6),
        height: this.u(S.scaleH),
        borderRadius: this.u(3),
        boxShadow: this.darkInk ? 'none' : `0 ${this.u(1)} ${this.u(3)} rgba(0,0,0,0.22)`
      }
    },
    footStyle() {
      const G = this.G
      return {
        left: this.u(G.x0 + 4),
        right: this.u(360 - G.x0 - G.cols * G.cw + 4),
        top: this.u(G.y0 + this.crop.rows * G.ch + (this.sticker ? 8 : 6)),
        height: this.u(18),
        gap: this.u(8),
        color: this.inkColor,
        textShadow: this.layerStyle.textShadow
      }
    },
    markStyle() {
      return {
        fontSize: this.u(12.5),
        fontWeight: 650,
        letterSpacing: '0.46em',
        lineHeight: 1,
        flex: 'none'
      }
    },
    urlStyle() {
      return {
        fontSize: this.u(11.5),
        fontWeight: 500,
        lineHeight: 1,
        letterSpacing: '0.01em',
        color: this.inkSoft,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        minWidth: 0
      }
    }
  },
  methods: {
    /** n units of the 360-wide card */
    u(n) {
      return `calc(var(--u) * ${+n.toFixed(3)})`
    },
    tint(a) {
      return this.darkInk ? `rgba(17,24,39,${a})` : `rgba(255,255,255,${a})`
    },
    flexAlign(align) {
      return align === 'start' ? 'flex-start' : align === 'end' ? 'flex-end' : 'center'
    },
    valueBase(align) {
      return {
        fontSize: this.u(S.val),
        lineHeight: 1.15,
        fontWeight: 500,
        letterSpacing: '-0.01em',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
        minWidth: 0,
        textAlign: align === 'start' ? 'left' : align === 'end' ? 'right' : 'center'
      }
    },
    /** a widget's box: its cells inset by 1 unit, content centred vertically */
    boxFor(it, align) {
      const G = this.G
      const r = cellRect(G, it, this.crop.off)
      const d = this.liveDrag
      const lifted = d && d.id === it.id
      const l = lifted ? d.left : r.l
      const t = lifted ? d.top - this.crop.off * G.ch : r.t
      const box = {
        position: 'absolute',
        left: this.u(l + 1),
        top: this.u(t + 1),
        width: this.u(r.w - 2),
        height: this.u(r.h - 2),
        boxSizing: 'border-box',
        padding: `0 ${this.u(2)}`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: this.flexAlign(align),
        borderRadius: this.u(10),
        minWidth: 0
      }
      const f = this.edit && this.flash && this.flash.id === it.id && !lifted ? this.flash : null
      if (f) {
        const ab = (f.n || 0) % 2 ? 'A' : 'B'
        box.animation =
          f.kind === 'nudge'
            ? `share-nudge-${ab} 420ms ease-in-out`
            : `share-pop-${ab} 560ms cubic-bezier(.2,.8,.2,1)`
      }
      if (lifted) {
        const noRoom = !!(d.ghost && !d.ghost.ok)
        Object.assign(box, {
          zIndex: 6,
          transform: d.trash ? 'scale(0.5)' : 'scale(1.06)',
          opacity: d.trash ? 0.6 : 1,
          background: noRoom ? 'rgba(220,38,38,0.32)' : this.tint(0.12),
          boxShadow: `inset 0 0 0 ${noRoom ? 1.5 : 1}px ${
            noRoom ? 'rgba(254,202,202,0.95)' : this.tint(0.5)
          }, 0 10px 24px rgba(0,0,0,0.28)`
        })
      }
      return box
    },
    arcLabel(x) {
      const w = 56
      return {
        position: 'absolute',
        top: 0,
        width: this.u(w),
        left: `clamp(0px, calc(${x}% - ${this.u(w / 2)}), calc(100% - ${this.u(w)}))`,
        textAlign: 'center',
        fontSize: this.u(S.small),
        lineHeight: 1.2,
        fontWeight: 500,
        color: this.inkSoft,
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap'
      }
    },
    /** a plain row: an icon and a value (and a unit) */
    rowItem(it, extra) {
      const align = alignFor(it, this.G)
      return {
        id: it.id,
        icon: SHARE_ICONS[it.id],
        glyph: this.glyphStyle,
        row: {
          gap: this.u(7),
          minHeight: this.u(S.val * 1.2),
          justifyContent: this.flexAlign(align)
        },
        valStyle: this.valueBase(align),
        unitStyle: this.unitStyle,
        ...extra
      }
    },
    /** one widget, or null when there is nothing to show for it */
    itemFor(it) {
      const t = this.$t
      const d = this.data
      const id = it.id
      const align = alignFor(it, this.G)
      const clip = { overflow: 'hidden', textOverflow: 'ellipsis' }
      switch (id) {
        case 'place': {
          if (!d.placeName) return null
          const item = this.rowItem(it, { value: d.placeName, spoken: d.placeName })
          item.glyph = {
            ...item.glyph,
            width: this.u(S.place),
            height: this.u(S.place),
            strokeWidth: 2
          }
          item.row.gap = this.u(5)
          item.valStyle = {
            ...item.valStyle,
            ...clip,
            fontSize: this.u(S.place),
            fontWeight: 600,
            letterSpacing: '0.005em',
            lineHeight: 1.25
          }
          return item
        }
        case 'date': {
          if (!d.dateLine) return null
          const item = this.rowItem(it, { icon: '', value: d.dateLine, spoken: d.dateLine })
          item.valStyle = {
            ...item.valStyle,
            ...clip,
            fontSize: this.u(S.date),
            fontWeight: 450,
            letterSpacing: 0,
            lineHeight: 1.3,
            color: this.inkSoft
          }
          return item
        }
        case 'temp': {
          if (!d.temp) return null
          // as big as its 2×2 footprint allows
          const [cw, ch] = SIZE.temp
          const n = d.temp.replace('°', '').length
          const fs = Math.min(
            116,
            (cw * this.G.cw - 8) / (n * 0.52 + 0.32),
            (ch * this.G.ch - 6) / 0.86
          )
          const item = this.rowItem(it, { icon: '', value: d.temp, spoken: d.temp })
          item.row.minHeight = 0
          item.valStyle = {
            ...item.valStyle,
            fontSize: this.u(fs),
            lineHeight: 0.86,
            fontWeight: 220,
            letterSpacing: '-0.055em',
            marginLeft: align === 'start' ? this.u(-fs * 0.055) : 0,
            fontVariationSettings: "'opsz' 144"
          }
          return item
        }
        case 'summary': {
          if (!d.summary) return null
          const long = d.summary.length > 14
          const item = this.rowItem(it, { icon: '', value: d.summary, spoken: d.summary })
          item.valStyle = {
            ...item.valStyle,
            overflow: 'hidden',
            fontSize: this.u(long ? S.summaryLong : S.summary),
            fontWeight: long ? 500 : 480,
            lineHeight: 1.15,
            whiteSpace: 'normal',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            textWrap: 'balance'
          }
          return item
        }
        case 'condition': {
          if (!d.summary) return null
          const kind = conditionKind(d.code)
          const night = this.pal.tod === 'night'
          const key =
            kind === 'clear'
              ? night
                ? 'night'
                : 'clear'
              : kind === 'partly'
              ? night
                ? 'nightPartly'
                : 'partly'
              : kind
          const item = this.rowItem(it, {
            icon: CONDITION_GLYPHS[key] || CONDITION_GLYPHS.partly,
            value: '',
            spoken: d.summary
          })
          item.glyph = {
            ...item.glyph,
            width: this.u(S.cond),
            height: this.u(S.cond),
            strokeWidth: 1.6
          }
          return item
        }
        case 'hilo': {
          if (!d.hi || !d.lo) return null
          const line = (key, dPath, text, soft) => ({
            key,
            d: dPath,
            text,
            style: {
              gap: this.u(3),
              fontSize: this.u(S.hilo),
              lineHeight: 1.2,
              fontWeight: 500,
              color: soft ? this.inkSoft : this.inkColor,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap'
            },
            icon: {
              width: this.u(S.hilo * 0.82),
              height: this.u(S.hilo * 0.82),
              flex: 'none',
              filter: this.iconShadow
            }
          })
          return {
            id,
            spoken: t('share.spoken.hilo', { hi: d.hi, lo: d.lo }),
            lines: [line('hi', ARROW_UP, d.hi, false), line('lo', ARROW_DOWN, d.lo, true)]
          }
        }
        case 'feels':
          if (!d.feelsTemp) return null
          return this.rowItem(it, { value: d.feelsTemp, spoken: d.feels })
        case 'wind': {
          if (!d.wind) return null
          const item = this.rowItem(it, {
            degree: d.wind.degree,
            value: d.wind.value,
            unit: d.wind.unit,
            spoken: d.wind.spoken
          })
          item.row.gap = this.u(4)
          item.unitStyle = { ...item.unitStyle, fontSize: this.u(11), marginLeft: this.u(2) }
          return item
        }
        case 'uv':
          if (d.uv == null) return null
          return this.rowItem(it, {
            badge: t('share.card.uv'),
            value: d.uvText,
            scale: uvScale(d.uv),
            spoken: t('share.spoken.uv', { value: d.uvText })
          })
        case 'aqi':
          if (d.aqi == null) return null
          return this.rowItem(it, {
            badge: t('share.card.aqi'),
            value: d.aqiText,
            scale: aqiScale(d.aqi),
            spoken: t('share.spoken.aqi', { value: d.aqiText })
          })
        case 'visibility':
          if (!d.visibility) return null
          return this.rowItem(it, {
            value: d.visibility.value,
            unit: d.visibility.unit,
            scale: visibilityScale(d.visibility.km, { dark: this.darkInk }),
            spoken: t('share.spoken.visibility', {
              value: d.visibility.value,
              unit: d.visibility.unit
            })
          })
        case 'rain':
        case 'humidity':
        case 'cloud':
          if (!d[id]) return null
          return this.rowItem(it, {
            value: d[id],
            spoken: t(`share.spoken.${id}`, { value: d[id] })
          })
        case 'golden':
          if (!d.golden) return null
          return this.rowItem(it, {
            value: d.golden,
            spoken: t('share.spoken.golden', { time: d.golden })
          })
        case 'tide':
          if (!d.tide) return null
          return this.rowItem(it, {
            value: d.tide.value,
            unit: d.tide.unit,
            rising: d.tide.rising,
            spoken: t(d.tide.rising ? 'share.spoken.tideRising' : 'share.spoken.tideFalling', {
              value: d.tide.value,
              unit: d.tide.unit
            })
          })
        case 'wear': {
          if (!d.wear) return null
          const item = this.rowItem(it, {
            icon: '',
            value: d.wear.headline,
            outfit: d.wear.outfit,
            figure: d.wear.figure,
            spoken: t('share.spoken.wear', { text: d.wear.headline }),
            figStyle: {
              height: this.u(Math.min(92, SIZE.wear[1] * this.G.ch - 10)),
              aspectRatio: '240 / 484',
              filter: this.darkInk
                ? 'none'
                : `drop-shadow(0 ${this.u(1)} ${this.u(3)} rgba(0,0,0,0.3))`
            }
          })
          item.row.gap = this.u(9)
          item.valStyle = {
            ...item.valStyle,
            overflow: 'hidden',
            fontSize: this.u(S.wear),
            whiteSpace: 'normal',
            lineHeight: 1.25,
            display: '-webkit-box',
            WebkitLineClamp: 4,
            WebkitBoxOrient: 'vertical',
            textAlign: 'left'
          }
          return item
        }
        case 'sun': {
          const arc = sunArc(d.rise, d.set, d.nowMin)
          if (!arc) return null
          return { id, arc, spoken: t('share.spoken.sun', { rise: d.sunrise, set: d.sunset }) }
        }
        case 'moon':
          if (!d.moon) return null
          return { id, moonPath: moonGlyphPath(17, d.moon.k, d.moon.waxing), spoken: d.moon.spoken }
        default:
          return null
      }
    },
    /** the sky's <svg>, for the export to paint to a canvas */
    skyElement() {
      return this.$refs.sky?.$el || null
    }
  }
}
</script>

<style scoped>
.share-w {
  transition: left 200ms cubic-bezier(0.2, 0.8, 0.2, 1), top 200ms cubic-bezier(0.2, 0.8, 0.2, 1),
    transform 160ms ease, opacity 160ms ease, box-shadow 120ms ease;
}

/* nothing is drawn on a widget that isn't moving: no hover outline, no ring, no ×. Keyboard
   focus is the only outline a widget ever gets */
.share-w-edit {
  cursor: grab;
  outline: none;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}

.share-w-edit:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 1px;
  box-shadow: 0 0 0 4px rgba(10, 14, 22, 0.45);
}

.share-w-ink.share-w-edit:focus-visible {
  outline-color: #111827;
  box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.6);
}

.share-w-lift {
  cursor: grabbing;
  transition: transform 160ms ease, opacity 160ms ease;
}

.share-fade {
  animation: share-fade-in 160ms ease;
}

.share-trash {
  position: absolute;
  left: 50%;
  bottom: 12px;
  z-index: 5;
  display: flex;
  width: 48px;
  height: 48px;
  margin-left: -24px;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  background: rgba(17, 24, 39, 0.7);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
  pointer-events: none;
  animation: share-fade-in 160ms ease;
  transition:
    transform 140ms ease,
    background-color 140ms ease;
}
.share-trash.is-over {
  background: #dc2626;
  transform: scale(1.16);
}

@keyframes share-fade-in {
  from {
    opacity: 0;
  }
}

/* two copies of each so the same widget can replay it (the name alternates with flash.n) */
@keyframes share-pop-A {
  0% {
    transform: scale(0.55);
    opacity: 0;
  }
  55% {
    transform: scale(1.1);
    opacity: 1;
  }
  100% {
    transform: scale(1);
  }
}

@keyframes share-pop-B {
  0% {
    transform: scale(0.55);
    opacity: 0;
  }
  55% {
    transform: scale(1.1);
    opacity: 1;
  }
  100% {
    transform: scale(1);
  }
}

@keyframes share-nudge-A {
  0%,
  100% {
    transform: rotate(0);
  }
  20% {
    transform: rotate(-2.5deg);
  }
  45% {
    transform: rotate(2.5deg);
  }
  70% {
    transform: rotate(-1.5deg);
  }
  88% {
    transform: rotate(0.8deg);
  }
}

@keyframes share-nudge-B {
  0%,
  100% {
    transform: rotate(0);
  }
  20% {
    transform: rotate(-2.5deg);
  }
  45% {
    transform: rotate(2.5deg);
  }
  70% {
    transform: rotate(-1.5deg);
  }
  88% {
    transform: rotate(0.8deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .share-w,
  .share-fade,
  .share-trash {
    transition: none !important;
    animation: none !important;
  }
}

.share-guide {
  position: absolute;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  pointer-events: none;
  border-color: rgba(255, 90, 90, 0.9);
  border-style: dashed;
  background: repeating-linear-gradient(
    135deg,
    rgba(255, 64, 64, 0.22) 0 6px,
    rgba(255, 64, 64, 0.08) 6px 12px
  );
}

.share-guide-label {
  margin: 4px;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  text-shadow: none;
}
</style>
