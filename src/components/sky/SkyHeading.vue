<template>
  <div class="min-w-0">
    <h2
      :id="id"
      class="text-[clamp(1.875rem,1.35rem+2.3vw,3.375rem)] font-semibold leading-[1.08] tracking-[-0.02em] [text-wrap:balance]"
    >
      {{ title }}
    </h2>
    <p
      v-if="line"
      data-line
      class="mt-3 max-w-[46ch] text-[15px] leading-[23px] tabular-nums text-muted-foreground [text-wrap:pretty]"
    >
      {{ line }}
    </p>
  </div>
</template>

<script>
export default {
  name: 'SkyHeading',
  props: {
    id: { type: String, default: undefined },
    title: { type: String, required: true },
    line: { type: String, default: '' }
  }
}
</script>
