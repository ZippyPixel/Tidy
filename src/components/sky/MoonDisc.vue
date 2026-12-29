<template>
  <!-- A small real moon: the near side from the lunar maps, lit to its phase. The 3D moon's
       stand-in where WebGL is missing, and the moon wherever many are drawn at once.
       `tilt` is the bearing of the lit edge and `north` of lunar north, clockwise from up. -->
  <svg viewBox="-50 -50 100 100" aria-hidden="true" class="block">
    <defs>
      <clipPath :id="`${id}-disc`"><circle r="48" /></clipPath>
      <clipPath :id="`${id}-lit`">
        <path :d="lit" :transform="`rotate(${(tilt - 90).toFixed(1)})`" />
      </clipPath>
    </defs>
    <circle r="48" class="fill-moon-shadow" />
    <g :clip-path="`url(#${id}-disc)`">
      <g :clip-path="`url(#${id}-lit)`">
        <circle r="49" class="fill-moon-lit" />
        <image
          href="/moon/disc.webp"
          x="-49"
          y="-49"
          width="98"
          height="98"
          :transform="`rotate(${north.toFixed(1)})`"
        />
      </g>
    </g>
  </svg>
</template>

<script>
import { useId } from 'vue'
import { moonLitPath } from '@/utils/astro'

export default {
  name: 'MoonDisc',
  props: {
    /** lit fraction 0–1 */
    k: { type: Number, required: true },
    tilt: { type: Number, default: 90 },
    north: { type: Number, default: 0 }
  },
  setup() {
    return { id: `moon-${useId()}` }
  },
  computed: {
    lit() {
      return moonLitPath(48, Math.max(0.015, this.k), true)
    }
  }
}
</script>
