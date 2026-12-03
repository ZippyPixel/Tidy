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
    <div class="flex min-h-14 items-center justify-between gap-4 rounded-[var(--radius)] pl-3 pr-2">
      <span>{{ $t('header.temperature') }}</span>
      <UnitToggle />
    </div>
    <div
      data-precise-row
      class="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-[var(--radius)] pl-3 pr-2 hover:bg-foreground/[0.06]"
      :class="{ 'pointer-events-none opacity-50': preciseBusy }"
      @click="togglePrecise"
    >
      <span class="flex min-w-0 flex-col">
        <span :id="preciseLabelId">{{ $t('header.preciseLocation') }}</span>
        <span
          v-if="preciseError"
          data-precise-error
          role="alert"
          class="text-[13px] leading-4 text-destructive"
        >{{ $t(preciseError) }}</span>
        <span
          v-else
          :id="preciseHintId"
          data-precise-hint
          class="text-[13px] leading-4 text-muted-foreground"
          :role="preciseNotice ? 'status' : undefined"
        >{{ $t(preciseHint) }}</span>
      </span>
      <UiSwitch
        data-precise-switch
        :model-value="precise"
        :disabled="preciseBusy"
        :aria-labelledby="preciseLabelId"
        :aria-describedby="preciseError ? undefined : preciseHintId"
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
import AppIcon from '@/components/common/AppIcon.vue'
import UnitToggle from '@/components/ui/UnitToggle.vue'
import { useId } from 'vue'
import { Switch } from '@/components/ui/switch'

export default {
  name: 'SettingsPanel',
  components: { AppIcon, UnitToggle, UiSwitch: Switch },
  // navigate: a link row was followed, so the surrounding sheet/popover should close
  emits: ['navigate'],
  setup() {
    return { themeLabelId: useId(), preciseLabelId: useId(), preciseHintId: useId() }
  },
  computed: {
    ...mapState(useThemeStore, ['isDark']),
    ...mapState(useLocationStore, {
      precise: 'precise',
      preciseBusy: 'busy',
      preciseError: 'error',
      preciseNotice: 'notice',
      precisePermission: 'permission'
    }),
    // under the label: a notice (unblocked, tap again), else what the setting means now
    preciseHint() {
      if (this.preciseNotice) return this.preciseNotice
      if (this.precise) return 'header.preciseLocationOn'
      if (this.precisePermission === 'denied') return 'header.preciseLocationBlocked'
      return 'header.preciseLocationOff'
    }
  },
  // know whether location is blocked before the tap (reading it never prompts)
  mounted() {
    this.watchPermission()
  },
  methods: {
    ...mapActions(useThemeStore, ['toggleTheme']),
    ...mapActions(useLocaleStore, ['toggleLocale']),
    ...mapActions(useLocationStore, ['setPrecise', 'watchPermission']),
    // the click is the user gesture that may show the browser's location prompt
    togglePrecise() {
      return this.setPrecise(!this.precise)
    }
  }
}
</script>
