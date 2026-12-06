<template>
  <div class="flex flex-col text-base">
    <!-- Settings rows, shared by the phone bottom sheet and the md+ popover.
         Rows are 56px tap targets; the whole row toggles its setting. -->
    <div
      class="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-[var(--radius)] pl-3 pr-2 hover:bg-foreground/[0.06]"
      @click="toggleTheme"
    >
      <span :id="themeLabelId">{{ $t('header.darkMode') }}</span>
      <UiSwitch
        :model-value="isDark"
        :aria-labelledby="themeLabelId"
        class="h-8 w-[52px] border-0 shadow-none data-[state=checked]:bg-primary data-[state=unchecked]:bg-muted data-[state=unchecked]:shadow-[inset_0_0_0_2px_hsl(var(--muted-foreground))]"
        thumb-class="shadow-none data-[state=checked]:size-6 data-[state=unchecked]:size-4 data-[state=checked]:translate-x-6 data-[state=unchecked]:translate-x-2 data-[state=checked]:bg-primary-foreground data-[state=unchecked]:bg-muted-foreground"
        @click.stop
        @update:model-value="toggleTheme"
      />
    </div>
    <!-- Units (design/units SPEC §7): opens the Units page. text-left, because a <button>
         centres its text and the label and units line must start at the left edge. -->
    <button
      ref="unitsRow"
      type="button"
      data-units-row-open
      class="flex h-14 items-center gap-3 rounded-[var(--radius)] pl-3 pr-2 text-left hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      :aria-labelledby="`${unitsLabelId} ${unitsGroupId}`"
      :aria-describedby="unitsLineId"
      @click="$emit('open-units')"
    >
      <span class="flex min-w-0 flex-1 flex-col">
        <span
          :id="unitsLabelId"
          class="truncate text-[15px] font-medium leading-5 [&:lang(bn)]:leading-[22px]"
        >{{ $t('units.title') }}</span>
        <span
          :id="unitsLineId"
          data-units-line
          class="h-4 truncate text-xs leading-4 text-muted-foreground tabular-nums [&:lang(bn)]:h-[18px] [&:lang(bn)]:leading-[18px]"
        >{{ unitsLine }}</span>
      </span>
      <span class="flex flex-none items-center gap-1.5 text-sm leading-5">
        <span :id="unitsGroupId" data-units-group-name>{{ $t(`units.systems.${system}`) }}</span>
        <AppIcon name="chevron-right" :size="18" class="text-muted-foreground" />
      </span>
    </button>
    <!-- Precise location (design/location-permission SPEC §2): always exactly 56px. Only
         the one-line subtitle and the lock's opacity change; the guidance itself is an
         overlay (location/LocationGuide), so nothing below this row ever moves. -->
    <div
      data-precise-row
      class="flex h-14 cursor-pointer items-center gap-3 rounded-[var(--radius)] pl-3 pr-1.5 hover:bg-foreground/[0.06]"
      @click="togglePrecise"
    >
      <span class="flex min-w-0 flex-1 flex-col">
        <span
          :id="preciseLabelId"
          class="truncate text-[15px] font-medium leading-5 [&:lang(bn)]:leading-[22px]"
        >{{ $t('location.label') }}</span>
        <span
          :id="preciseHintId"
          data-precise-hint
          class="flex h-4 min-w-0 items-center gap-1.5 text-xs leading-4 text-muted-foreground [&:lang(bn)]:h-[18px] [&:lang(bn)]:leading-[18px]"
        >
          <span
            v-if="subtitle.spinner"
            aria-hidden="true"
            class="size-3 flex-none rounded-full border-[1.5px] border-muted-foreground/30 border-t-muted-foreground motion-safe:animate-spin"
          />
          <span class="truncate">{{ $t(subtitle.key) }}</span>
        </span>
      </span>
      <span
        data-precise-lock
        aria-hidden="true"
        class="flex size-5 flex-none items-center justify-center text-muted-foreground transition-opacity duration-200 ease-standard"
        :class="subtitle.lock ? 'opacity-100' : 'opacity-0'"
      >
        <AppIcon name="lock" :size="16" />
      </span>
      <UiSwitch
        data-precise-switch
        :model-value="precise"
        :disabled="preciseBusy"
        :aria-labelledby="preciseLabelId"
        :aria-describedby="preciseHintId"
        class="h-8 w-[52px] shrink-0 border-0 shadow-none data-[state=checked]:bg-primary data-[state=unchecked]:bg-muted data-[state=unchecked]:shadow-[inset_0_0_0_2px_hsl(var(--muted-foreground))]"
        thumb-class="shadow-none data-[state=checked]:size-6 data-[state=unchecked]:size-4 data-[state=checked]:translate-x-6 data-[state=unchecked]:translate-x-2 data-[state=checked]:bg-primary-foreground data-[state=unchecked]:bg-muted-foreground"
        @click.stop
        @update:model-value="setPrecise"
      />
    </div>
    <button
      type="button"
      class="flex min-h-14 items-center justify-between gap-4 rounded-[var(--radius)] pl-3 pr-2 text-left hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      :title="$t('header.switchLanguage')"
      @click="toggleLocale"
    >
      <span>{{ $t('header.language') }}</span>
      <span class="flex items-center gap-2">
        <AppIcon name="languages" :size="18" />
        {{ $t('languageName') }}
        <AppIcon name="chevron-right" :size="18" class="text-muted-foreground" />
      </span>
    </button>
    <div aria-hidden="true" class="mx-3 my-1.5 h-px bg-border" />
    <NuxtLink
      to="/about"
      class="flex min-h-14 items-center justify-between gap-4 rounded-[var(--radius)] pl-3 pr-2 hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      @click="$emit('navigate')"
    >
      <span>{{ $t('header.about') }}</span>
      <AppIcon name="chevron-right" :size="18" class="text-muted-foreground" />
    </NuxtLink>
  </div>
</template>

<script>
import { mapState, mapActions } from 'pinia'
import useThemeStore from '@/stores/theme'
import useLocaleStore from '@/stores/locale'
import useLocationStore from '@/stores/location'
import useUnitStore from '@/stores/unit'
import { MEASURES, shortKey } from '@/utils/units'
import { subtitleFor } from '@/utils/geoPermission'
import AppIcon from '@/components/common/AppIcon.vue'
import { useId } from 'vue'
import { Switch } from '@/components/ui/switch'

export default {
  name: 'SettingsPanel',
  components: { AppIcon, UiSwitch: Switch },
  // navigate: a link row was followed, so the surrounding sheet/popover should close;
  // open-units: the Units row was pressed (SettingsMenu shows the Units page)
  emits: ['navigate', 'open-units'],
  setup() {
    return {
      themeLabelId: useId(),
      preciseLabelId: useId(),
      preciseHintId: useId(),
      unitsLabelId: useId(),
      unitsGroupId: useId(),
      unitsLineId: useId()
    }
  },
  computed: {
    ...mapState(useThemeStore, ['isDark']),
    ...mapState(useUnitStore, ['system', 'units']),
    /** "°C · km/h · mm · km · hPa · m" */
    unitsLine() {
      return MEASURES.map((m) => this.$t(shortKey(this.units[m]))).join(' · ')
    },
    ...mapState(useLocationStore, {
      precise: 'precise',
      preciseBusy: 'busy',
      precisePermission: 'permission',
      preciseWasDenied: 'wasDenied',
      preciseGuide: 'guide'
    }),
    // the row's subtitle, lock and spinner (utils/geoPermission, SPEC §2)
    subtitle() {
      return subtitleFor({
        precise: this.precise,
        guidePhase: this.preciseGuide.open ? this.preciseGuide.phase : null,
        permission: this.precisePermission,
        wasDenied: this.preciseWasDenied
      })
    }
  },
  methods: {
    ...mapActions(useThemeStore, ['toggleTheme']),
    ...mapActions(useLocaleStore, ['toggleLocale']),
    ...mapActions(useLocationStore, ['setPrecise']),
    // the click is the user gesture that may show the browser's location prompt; when
    // location is blocked it opens the guidance instead (stores/location requestPrecise)
    /** back from the Units page: focus returns to its row */
    focusUnitsRow() {
      this.$refs.unitsRow?.focus({ preventScroll: true })
    },
    togglePrecise() {
      if (this.preciseBusy) return
      return this.setPrecise(!this.precise)
    }
  }
}
</script>
