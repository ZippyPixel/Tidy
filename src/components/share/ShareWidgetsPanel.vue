<template>
  <div class="flex flex-col gap-[18px] md:gap-[22px]">
    <!-- start from a moment (pressed only while the card is untouched), or clear the card -->
    <section class="flex min-w-0 flex-col gap-2.5" aria-labelledby="share-moments-title">
      <div class="flex items-center justify-between gap-2">
        <h3 id="share-moments-title" class="text-sm font-medium leading-5 text-muted-foreground">{{ $t('share.widgets.start') }}</h3>
        <button
          type="button"
          class="h-7 rounded-full px-1.5 text-[13px] font-semibold text-primary outline-ring focus-visible:outline focus-visible:outline-2 disabled:cursor-default disabled:text-muted-foreground disabled:opacity-50"
          :disabled="!layout.length"
          @click="$emit('clear')"
        >
          {{ $t('share.widgets.clear') }}
        </button>
      </div>
      <div class="share-row -mx-4 -mt-0.5 flex gap-2 overflow-x-auto px-4 pb-1 pt-0.5 md:mx-0 md:flex-wrap md:overflow-visible md:p-0">
        <button
          v-for="m in moments"
          :key="m.id"
          type="button"
          :aria-pressed="String(m.on)"
          class="share-chip h-[34px] flex-none pl-2.5 text-[13px]"
          @click="$emit('moment', m.id)"
        >
          <ShareIcon :name="m.icon" :size="16" :stroke-width="2" />{{ $t(`share.moments.${m.id}.name`) }}
        </button>
      </div>
    </section>

    <p class="text-[13px] leading-[18px] text-muted-foreground [text-wrap:pretty]">
      {{ $t(phone ? 'share.widgets.hintPhone' : 'share.widgets.hintComputer') }}
    </p>

    <!-- the tiles: tap adds a widget at the first free spot, a ticked one comes off -->
    <section v-for="g in groups" :key="g.id" class="flex min-w-0 flex-col gap-2" :aria-label="$t(`share.widgets.groups.${g.id}`)">
      <h3 class="text-[13px] font-medium leading-[18px] text-muted-foreground">{{ $t(`share.widgets.groups.${g.id}`) }}</h3>
      <div data-vaul-no-drag class="grid grid-cols-4 gap-2 md:grid-cols-3 lg:grid-cols-2">
        <button
          v-for="it in g.items"
          :key="it.id"
          type="button"
          class="share-tile"
          :data-add="it.id"
          :aria-pressed="String(it.on)"
          :aria-label="it.label"
          :title="it.title"
          :disabled="it.off"
          @click="$emit('tile', it.id, $event)"
          @pointerdown="$emit('tile-pointerdown', $event, it.id)"
        >
          <span class="flex items-start justify-between gap-1">
            <span class="share-tile-dot">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                width="17"
                height="17"
                :fill="it.id === 'wind' ? 'currentColor' : 'none'"
                :stroke="it.id === 'wind' ? 'none' : 'currentColor'"
                stroke-width="1.9"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path :d="it.icon" />
              </svg>
              <span v-if="it.on" class="share-tile-check"><ShareIcon name="check" :size="9" :stroke-width="4" /></span>
            </span>
            <span aria-hidden="true" class="flex-none rounded-md bg-muted px-[5px] text-[10.5px] font-semibold tabular-nums leading-4 text-muted-foreground">{{ it.size }}</span>
          </span>
          <span class="share-tile-name">{{ it.name }}</span>
        </button>
      </div>
    </section>
  </div>
</template>

<script>
import ShareIcon from '@/components/share/ShareIcon.vue'
import { SHARE_ICONS } from '@/components/share/icons'
import { GROUPS, SIZE } from '@/utils/share/shareGrid'
import { MOMENT_IDS } from '@/utils/share/shareContent'

const MOMENT_ICON = { today: 'today', beach: 'tide', sky: 'moon', outfit: 'wear' }

export default {
  name: 'ShareWidgetsPanel',
  components: { ShareIcon },
  props: {
    /** the card's widgets now */
    layout: { type: Array, required: true },
    moment: { type: String, required: true },
    /** the card still shows the moment's preset */
    pristine: { type: Boolean, default: true },
    /** Location is Off in Settings: its tile is disabled */
    placeOff: { type: Boolean, default: false },
    phone: { type: Boolean, default: false }
  },
  emits: ['moment', 'clear', 'tile', 'tile-pointerdown'],
  computed: {
    moments() {
      return MOMENT_IDS.map((id) => ({
        id,
        icon: MOMENT_ICON[id],
        on: this.pristine && this.moment === id
      }))
    },
    groups() {
      const t = this.$t
      const onIds = new Set(this.layout.map((o) => o.id))
      return Object.entries(GROUPS).map(([id, ids]) => ({
        id,
        items: ids.map((wid) => {
          const on = onIds.has(wid)
          const off = wid === 'place' && this.placeOff
          const [w, h] = SIZE[wid]
          const name = t(`share.widgets.names.${wid}`)
          const how = this.phone ? 'Phone' : 'Computer'
          return {
            id: wid,
            name,
            icon: SHARE_ICONS[wid],
            size: `${w}×${h}`,
            on,
            off,
            label: t(on ? 'share.widgets.tileOn' : 'share.widgets.tileOff', { name, w, h }),
            title: off
              ? t('share.widgets.titleLocationOff')
              : t(on ? `share.widgets.titleOn${how}` : `share.widgets.titleAdd${how}`)
          }
        })
      }))
    }
  }
}
</script>

<style scoped>
.share-row {
  scrollbar-width: none;
}
.share-row::-webkit-scrollbar {
  display: none;
}

.share-tile {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 76px;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  padding: 8px 6px 9px 7px;
  border-radius: 14px;
  border: 1px solid hsl(var(--border));
  background: hsl(var(--card));
  color: hsl(var(--foreground));
  text-align: left;
  cursor: pointer;
  touch-action: pan-y;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  outline-color: hsl(var(--ring));
  outline-offset: 2px;
  transition:
    background-color 140ms,
    border-color 140ms;
}
.share-tile:focus-visible {
  outline-style: solid;
  outline-width: 2px;
}
.share-tile:not(:disabled):hover {
  border-color: hsl(var(--primary) / 0.45);
}
.share-tile[aria-pressed='true'] {
  border-color: hsl(var(--primary) / 0.4);
  background: hsl(var(--accent) / 0.6);
}
.share-tile:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}
@media (min-width: 768px) {
  .share-tile {
    min-height: 80px;
    padding: 10px 10px 11px;
    cursor: grab;
  }
}

.share-tile-dot {
  position: relative;
  display: flex;
  width: 30px;
  height: 30px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: hsl(var(--secondary));
  color: hsl(var(--foreground));
  transition: background-color 140ms;
}
.share-tile[aria-pressed='true'] .share-tile-dot {
  background: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
}
.share-tile-check {
  position: absolute;
  right: -3px;
  bottom: -3px;
  display: flex;
  width: 15px;
  height: 15px;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: hsl(var(--background));
  color: hsl(var(--primary));
  box-shadow: 0 0 0 1.5px hsl(var(--primary));
}

.share-tile-name {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 15px;
  letter-spacing: -0.005em;
  hyphens: auto;
}
@media (min-width: 768px) {
  .share-tile-name {
    font-size: 13px;
    line-height: 16px;
    letter-spacing: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .share-tile,
  .share-tile-dot {
    transition: none;
  }
}
</style>
