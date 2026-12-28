<template>
  <!-- for pages that open on a full-bleed night scene (/sun-moon): the header floats over it and
       the page sets its own widths. Everything else about the shell is layouts/default.vue. -->
  <div>
    <AppHeader overlay />
    <main class="pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      <slot />
    </main>
  </div>
</template>

<script>
import AppHeader from '@/components/layout/AppHeader.vue'

export default {
  name: 'ImmersiveLayout',
  components: { AppHeader }
}
</script>
