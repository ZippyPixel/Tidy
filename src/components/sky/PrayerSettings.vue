<template>
  <!-- how the times are worked out: the method (Fajr and Isha angles) and Asr's shadow -->
  <div class="flex items-center justify-between gap-3">
    <span class="text-sm text-muted-foreground">{{ $t('sky.prayer.method') }}</span>
    <button
      type="button"
      data-method
      :aria-label="methodAria"
      class="inline-flex h-11 min-w-0 items-center gap-1.5 rounded-full border px-4 text-sm outline-ring hover:bg-foreground/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      @click="prayerStore.cycleMethod()"
    >
      <span class="truncate font-semibold">{{ methodName }}</span>
      <span class="whitespace-nowrap tabular-nums text-muted-foreground">{{ angles }}</span>
      <AppIcon name="chevrons-up-down" :size="14" :stroke-width="2" class="flex-none" />
    </button>
  </div>
  <div class="flex items-center justify-between gap-3">
    <span class="text-sm text-muted-foreground">{{ $t('sky.prayer.asr') }}</span>
    <div
      role="group"
      :aria-label="$t('sky.prayer.asrLabel')"
      class="relative grid h-11 grid-cols-2 rounded-full bg-muted p-[3px]"
      :style="{ '--pad': '3px', '--index': prayerStore.hanafi ? 1 : 0 }"
    >
      <span
        aria-hidden="true"
        class="tidy-toggle-thumb pointer-events-none absolute rounded-full"
      />
      <button
        v-for="opt in asrOptions"
        :key="opt.key"
        type="button"
        :data-asr="opt.key"
        :aria-pressed="String(opt.on)"
        class="tidy-toggle-option relative h-[38px] rounded-full px-4 text-sm font-semibold outline-ring focus-visible:outline focus-visible:outline-2"
        :class="opt.on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'"
        @click="prayerStore.setHanafi(opt.hanafi)"
      >
        {{ $t(`sky.prayer.${opt.key}`) }}
      </button>
    </div>
  </div>
  <p class="text-[13px] leading-[19px] text-muted-foreground [text-wrap:pretty]">
    {{ $t('sky.prayer.note') }}
  </p>
</template>

<script>
import { mapStores } from 'pinia'
import AppIcon from '@/components/common/AppIcon.vue'
import skyMixin from '@/mixins/skyMixin'
import usePrayerStore from '@/stores/prayer'
import { METHODS } from '@/utils/sky'

export default {
  name: 'PrayerSettings',
  components: { AppIcon },
  mixins: [skyMixin],
  computed: {
    ...mapStores(usePrayerStore),
    method() {
      return METHODS[this.prayerStore.method] ?? METHODS[0]
    },
    methodName() {
      return this.$t(`sky.prayer.methods.${this.method.key}`)
    },
    angles() {
      return `${this.angle(this.method.fajr, 'sky')} / ${this.angle(this.method.isha, 'sky')}`
    },
    methodAria() {
      return this.$t('sky.prayer.methodAria', {
        name: this.methodName,
        fajr: this.angle(this.method.fajr),
        isha: this.angle(this.method.isha)
      })
    },
    asrOptions() {
      return [
        { key: 'standard', hanafi: false, on: !this.prayerStore.hanafi },
        { key: 'hanafi', hanafi: true, on: this.prayerStore.hanafi }
      ]
    }
  },
  methods: {
    /** 18 or 17.5, with its degree sign unless it is for a sentence */
    angle(value, sign) {
      const digits = value % 1 ? 1 : 0
      return sign ? this.skyDegrees(value, digits) : this.skyNumber(value, digits)
    }
  }
}
</script>
