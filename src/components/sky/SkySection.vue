<template>
  <!-- One chapter of the Sun & Moon page: a large light heading and open space, no card.
       `night` puts it back in the dark sky whatever the theme; otherwise it is on the ground,
       in the theme's own surfaces. Contents marked .sky-reveal / .sky-unroll wait until it is seen. -->
  <section
    ref="root"
    :aria-labelledby="titleId"
    :data-seen="seen ? '' : undefined"
    class="relative overflow-x-clip"
    :class="night ? 'dark bg-night text-foreground' : ''"
  >
    <div
      class="page-gutter mx-auto w-full max-w-7xl py-[clamp(3.75rem,8.5vw,8rem)]"
      :class="innerClass"
    >
      <slot name="heading" :title-id="titleId">
        <SkyHeading :id="titleId" :title="title" :line="line" class="sky-reveal" />
      </slot>
      <slot />
    </div>
  </section>
</template>

<script>
import { ref, useId } from 'vue'
import { useSeen } from '@/composables/useSeen'
import SkyHeading from './SkyHeading.vue'

export default {
  name: 'SkySection',
  components: { SkyHeading },
  props: {
    title: { type: String, required: true },
    /** a quiet line under the heading */
    line: { type: String, default: '' },
    night: { type: Boolean, default: false },
    innerClass: { type: [String, Array], default: '' }
  },
  setup() {
    const root = ref(null)
    return { root, seen: useSeen(root), titleId: useId() }
  }
}
</script>
