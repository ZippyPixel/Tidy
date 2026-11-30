<template>
  <div class="flex flex-col gap-[18px] md:gap-[22px]">
    <!-- background: Photo without a photo opens the picker; the look changes once one is chosen -->
    <section class="flex flex-col gap-2.5" aria-labelledby="share-look-title">
      <h3 id="share-look-title" class="text-sm font-medium leading-5 text-muted-foreground">{{ $t('share.settings.background') }}</h3>
      <div role="radiogroup" aria-labelledby="share-look-title" class="flex gap-2" @keydown="onRadioKey($event, looks)">
        <button
          v-for="l in looks"
          :key="l.id"
          type="button"
          role="radio"
          :aria-checked="String(l.on)"
          :tabindex="l.on ? 0 : -1"
          class="flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-tile p-1.5 pb-2.5 text-left outline-ring transition-[box-shadow,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px]"
          :class="l.on ? 'bg-accent/45 shadow-[0_0_0_2px_hsl(var(--primary))]' : 'bg-card shadow-[inset_0_0_0_1px_hsl(var(--border))] hover:bg-foreground/[0.04]'"
          @click="l.pick()"
        >
          <span aria-hidden="true" class="relative mb-1.5 block h-14 w-full overflow-hidden rounded-[10px] md:h-[60px]" :style="{ background: l.bg }">
            <span class="absolute left-2 top-[5px] text-xl font-light leading-none tracking-[-0.04em] text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.3)]">{{ thumbTemp }}</span>
            <span class="absolute inset-x-2 bottom-[7px] flex flex-col gap-[3px]">
              <span class="block h-[3px] w-[58%] rounded-sm bg-white/85" />
              <span class="block h-[3px] w-[38%] rounded-sm bg-white/60" />
            </span>
            <span v-if="l.on" class="absolute right-[5px] top-[5px] flex size-[18px] items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_1px_3px_rgba(0,0,0,0.3)]">
              <ShareIcon name="check" :size="12" :stroke-width="3" />
            </span>
          </span>
          <span class="px-1 text-sm font-semibold leading-[18px]">{{ $t(`share.look.${l.id}`) }}</span>
          <span class="px-1 text-xs leading-4 text-muted-foreground">{{ l.hint }}</span>
        </button>
      </div>
    </section>

    <!-- the photo: it stays on this device -->
    <section v-if="look === 'photo' && photo" class="flex flex-col gap-2.5" aria-labelledby="share-photo-title">
      <h3 id="share-photo-title" class="text-sm font-medium leading-5 text-muted-foreground">{{ $t('share.photo.title') }}</h3>
      <div class="flex min-w-0 items-center gap-3 rounded-tile border bg-card p-2.5">
        <span aria-hidden="true" class="size-11 flex-none rounded-lg bg-cover bg-center" :style="{ backgroundImage: `url(&quot;${photo.url}&quot;)` }" />
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span class="truncate text-sm font-medium leading-5">{{ photo.name }}</span>
          <span class="text-xs leading-4 text-muted-foreground">{{ $t('share.photo.meta', { size: photoSize }) }}</span>
        </div>
        <button type="button" class="share-small-btn" @click="$emit('pick-photo')">{{ $t('share.photo.change') }}</button>
      </div>
      <button
        v-if="takenLabel"
        type="button"
        role="switch"
        :aria-checked="String(useTaken)"
        class="flex w-full items-center justify-between gap-3 rounded-tile border bg-card px-3 py-2.5 text-left outline-ring focus-visible:outline focus-visible:outline-2"
        @click="$emit('update:useTaken', !useTaken)"
      >
        <span class="flex min-w-0 flex-col gap-0.5">
          <span class="text-sm font-medium leading-5">{{ $t('share.photo.taken') }}</span>
          <span class="text-xs leading-4 text-muted-foreground">{{ $t('share.photo.takenHint', { when: takenLabel }) }}</span>
        </span>
        <span aria-hidden="true" class="share-switch" :data-on="useTaken" />
      </button>
      <p v-if="useTaken && !hasWeather" class="text-xs leading-4 text-muted-foreground">{{ $t('share.photo.noWeather') }}</p>
    </section>

    <!-- size for sky and photo; text colour for the sticker -->
    <section class="flex flex-col gap-2.5" aria-labelledby="share-size-title">
      <h3 id="share-size-title" class="text-sm font-medium leading-5 text-muted-foreground">
        {{ $t(sticker ? 'share.size.inkTitle' : 'share.size.title') }}
      </h3>
      <div role="radiogroup" aria-labelledby="share-size-title" class="share-seg" @keydown="onRadioKey($event, sizes)">
        <button
          v-for="z in sizes"
          :key="z.id"
          type="button"
          role="radio"
          :aria-checked="String(z.on)"
          :tabindex="z.on ? 0 : -1"
          class="share-seg-btn"
          @click="z.pick()"
        >
          <span aria-hidden="true" class="flex-none" :style="z.shape" />{{ z.name }}
        </button>
      </div>
      <span class="text-[13px] leading-[18px] text-muted-foreground [text-wrap:pretty]">{{ $t(`share.settings.sizeHint.${sticker ? 'sticker' : format}`) }}</span>
    </section>

    <!-- location: City, Region or Off (no place on the card, none in the link) -->
    <section class="flex flex-col gap-2.5" aria-labelledby="share-place-title">
      <h3 id="share-place-title" class="text-sm font-medium leading-5 text-muted-foreground">{{ $t('share.settings.location') }}</h3>
      <div role="radiogroup" aria-labelledby="share-place-title" class="share-seg" @keydown="onRadioKey($event, places)">
        <button
          v-for="pl in places"
          :key="pl.id"
          type="button"
          role="radio"
          :aria-checked="String(pl.on)"
          :tabindex="pl.on ? 0 : -1"
          class="share-seg-btn"
          @click="pl.pick()"
        >
          {{ pl.name }}
        </button>
      </div>
      <span class="text-[13px] leading-[18px] text-muted-foreground [text-wrap:pretty]">{{ $t(`share.settings.placeHint.${place}`) }}</span>
    </section>

    <button
      type="button"
      role="switch"
      :aria-checked="String(link)"
      class="flex min-h-[60px] w-full items-center justify-between gap-4 border-y py-3 text-left outline-ring focus-visible:outline focus-visible:outline-2"
      @click="$emit('update:link', !link)"
    >
      <span class="flex min-w-0 flex-col gap-0.5">
        <span class="text-[15px] font-medium leading-5">{{ $t('share.privacy.link') }}</span>
        <span class="text-[13px] leading-[18px] text-muted-foreground">{{ $t('share.settings.linkHint', { site }) }}</span>
      </span>
      <span aria-hidden="true" class="share-switch" :data-on="link" />
    </button>

    <div class="flex items-start gap-3 rounded-tile bg-accent/50 p-3.5">
      <span class="mt-px text-primary"><ShareIcon name="shield" :size="20" :stroke-width="2" /></span>
      <span class="text-[13px] leading-[19px] [text-wrap:pretty]">{{ $t('share.settings.note') }}</span>
    </div>
  </div>
</template>

<script>
import ShareIcon from '@/components/share/ShareIcon.vue'
import weatherMixin from '@/mixins/weatherMixin'

const LOOK_BG = {
  sky: 'linear-gradient(180deg, #174F9E, #2E76C9 60%, #5A97DA)',
  photo: 'linear-gradient(180deg, #2B4677, #C48683 50%, #5D7E9B 57%, #20405A 78%, #D6B184 80%)',
  sticker: 'repeating-conic-gradient(#3A404B 0% 25%, #2B3039 0% 50%) 50% / 8px 8px'
}

export default {
  name: 'ShareSettingsPanel',
  components: { ShareIcon },
  props: {
    look: { type: String, required: true },
    format: { type: String, required: true },
    ink: { type: String, required: true },
    /** 'city' | 'region' | 'off' */
    place: { type: String, required: true },
    link: { type: Boolean, default: true },
    /** { url, name, size } */
    photo: { type: Object, default: null },
    takenLabel: { type: String, default: '' },
    useTaken: { type: Boolean, default: false },
    hasWeather: { type: Boolean, default: true },
    thumbTemp: { type: String, default: '' },
    /** the site as printed on the card */
    site: { type: String, default: '' }
  },
  emits: ['update:look', 'update:format', 'update:ink', 'update:place', 'update:link', 'update:useTaken', 'pick-photo'],
  computed: {
    sticker() {
      return this.look === 'sticker'
    },
    photoSize() {
      return weatherMixin.methods.formatNumber(Math.round(((this.photo?.size || 0) / 1048576) * 10) / 10)
    },
    looks() {
      const t = this.$t
      return ['sky', 'photo', 'sticker'].map((id) => ({
        id,
        bg: LOOK_BG[id],
        on: this.look === id,
        hint: t(`share.settings.lookHint.${id === 'photo' && this.photo ? 'photoChosen' : id}`),
        // Photo with no photo yet opens the picker; the look only changes once one is chosen
        pick: () => (id === 'photo' && !this.photo ? this.$emit('pick-photo') : this.$emit('update:look', id))
      }))
    },
    sizes() {
      const t = this.$t
      if (this.sticker) {
        return ['white', 'dark'].map((id) => ({
          id,
          name: t(`share.settings.ink.${id}`),
          on: this.ink === id,
          pick: () => this.$emit('update:ink', id),
          shape: { width: '12px', height: '12px', borderRadius: '999px', background: id === 'dark' ? '#111827' : '#ffffff', boxShadow: '0 0 0 1px rgba(127,127,127,0.6)' }
        }))
      }
      return [
        ['story', 9, 16],
        ['post', 12, 15],
        ['square', 14, 14]
      ].map(([id, w, h]) => ({
        id,
        name: t(`share.size.${id}`),
        on: this.format === id,
        pick: () => this.$emit('update:format', id),
        shape: { width: `${w * 0.8}px`, height: `${h * 0.8}px`, borderRadius: '2px', border: '1.5px solid currentColor', boxSizing: 'border-box' }
      }))
    },
    places() {
      return ['city', 'region', 'off'].map((id) => ({
        id,
        name: this.$t(id === 'off' ? 'share.settings.off' : `share.privacy.${id}`),
        on: this.place === id,
        pick: () => this.$emit('update:place', id)
      }))
    }
  },
  methods: {
    /** arrow keys move through a radio group, picking as they go */
    onRadioKey(event, list) {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
      event.preventDefault()
      const n = list.length
      const i = Math.max(0, list.findIndex((x) => x.on))
      const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1
      const next = (i + step + n) % n
      list[next].pick()
      const group = event.currentTarget
      this.$nextTick(() => group.querySelectorAll('[role="radio"]')[next]?.focus())
    }
  }
}
</script>
