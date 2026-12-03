<template>
  <ol class="flex flex-col gap-2" data-location-steps>
    <!-- Numbered steps (SPEC §3). Browser menu words are **bold** in the locale strings and
         rendered as spans here, without v-html. -->
    <li
      v-for="(key, i) in steps"
      :key="key"
      class="flex gap-2.5 text-sm leading-5 [&:lang(bn)]:leading-[23px]"
    >
      <span
        aria-hidden="true"
        class="-mt-px grid size-[22px] flex-none place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground"
        >{{ formatNumber(i + 1) }}</span
      >
      <span>
        <template v-for="(part, j) in parts(key)" :key="j">
          <span v-if="part.bold" class="font-semibold">{{ part.text }}</span>
          <template v-else>{{ part.text }}</template>
        </template>
      </span>
    </li>
  </ol>
</template>

<script>
import weatherMixin from '@/mixins/weatherMixin'
import { boldParts } from '@/utils/geoPermission'

export default {
  name: 'LocationSteps',
  mixins: [weatherMixin],
  props: {
    steps: { type: Array, required: true }
  },
  methods: {
    parts(key) {
      return boldParts(this.$t(key))
    }
  }
}
</script>
