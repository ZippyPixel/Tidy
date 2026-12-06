<template>
  <div
    class="settings-pages relative overflow-y-clip [overflow-clip-margin:4px]"
    :style="height ? { height: `${height}px` } : undefined"
  >
    <!-- Settings and Units, side by side in one surface (design/units SPEC §7–8). The page
         on screen is in flow; the other lies on top of it, 32px aside, transparent and
         inert. The height follows the page on screen (measured: a CSS height can't
         animate between two auto heights). -->
    <div
      ref="main"
      data-settings-page="main"
      class="settings-page"
      :class="page === 'main' ? 'relative' : 'absolute inset-x-0 top-0 -translate-x-8 opacity-0'"
      :aria-hidden="page === 'main' ? undefined : 'true'"
      :inert="page !== 'main' || undefined"
    >
      <slot name="main-header" />
      <SettingsPanel ref="panel" @navigate="$emit('navigate')" @open-units="$emit('open-units')" />
    </div>
    <div
      ref="units"
      data-settings-page="units"
      class="settings-page"
      :class="page === 'units' ? 'relative' : 'absolute inset-x-0 top-0 translate-x-8 opacity-0'"
      :aria-hidden="page === 'units' ? undefined : 'true'"
      :inert="page !== 'units' || undefined"
    >
      <SettingsUnits ref="unitsPage" :sheet="sheet" @back="$emit('back')" @close="$emit('close')" />
    </div>
  </div>
</template>

<script>
import SettingsPanel from '@/components/layout/SettingsPanel.vue'
import SettingsUnits from '@/components/layout/SettingsUnits.vue'

export default {
  name: 'SettingsPages',
  components: { SettingsPanel, SettingsUnits },
  props: {
    /** 'main' | 'units' */
    page: { type: String, default: 'main' },
    sheet: { type: Boolean, default: false }
  },
  emits: ['navigate', 'open-units', 'back', 'close'],
  data() {
    return { heights: { main: 0, units: 0 } }
  },
  computed: {
    height() {
      return this.heights[this.page] || 0
    }
  },
  watch: {
    // focus moves with the page: to the Units title, or back to the Units row (SPEC §9)
    page(page) {
      this.$nextTick(() => {
        if (page === 'units') this.$refs.unitsPage?.focusTitle()
        else this.$refs.panel?.focusUnitsRow()
      })
    }
  },
  mounted() {
    if (typeof ResizeObserver === 'undefined') return
    this.observer = new ResizeObserver(() => this.measure())
    this.observer.observe(this.$refs.main)
    this.observer.observe(this.$refs.units)
    this.measure()
  },
  beforeUnmount() {
    this.observer?.disconnect()
  },
  methods: {
    measure() {
      const main = this.$refs.main?.offsetHeight || 0
      const units = this.$refs.units?.offsetHeight || 0
      if (main !== this.heights.main || units !== this.heights.units) this.heights = { main, units }
    }
  }
}
</script>

<style scoped>
/* 260ms slide, 200ms fade, the surface's height on the same curve; reduced motion: instant */
.settings-pages {
  transition: height 260ms var(--ease-standard);
}

.settings-page {
  transition: transform 260ms var(--ease-standard), opacity 200ms var(--ease-standard);
}

@media (prefers-reduced-motion: reduce) {
  .settings-pages,
  .settings-page {
    transition: none;
  }
}
</style>
