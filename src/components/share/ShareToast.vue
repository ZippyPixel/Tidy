<template>
  <!-- the pill over the bottom of the card: what just happened, with Undo when it can be undone.
       The page reads the same words out in its own polite live region. -->
  <Transition name="share-toast">
    <div
      v-if="toast"
      :key="toast.n"
      class="share-toast absolute bottom-3 left-1/2 z-[8] flex min-h-11 max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full bg-foreground py-1.5 pl-4 text-sm font-medium leading-[18px] text-background shadow-[0_8px_24px_hsl(220_30%_6%/0.3)] md:bottom-[58px]"
      :class="toast.undo ? 'pr-1.5' : 'pr-4'"
    >
      <span class="min-w-0 truncate">{{ toast.text }}</span>
      <button
        v-if="toast.undo"
        type="button"
        class="h-8 flex-none rounded-full bg-background/[0.16] px-3.5 text-sm font-bold text-background outline-ring focus-visible:outline focus-visible:outline-2"
        @click="$emit('undo')"
      >
        {{ $t('share.toast.undo') }}
      </button>
    </div>
  </Transition>
</template>

<script>
export default {
  name: 'ShareToast',
  props: {
    /** { text, undo: boolean, n } or null */
    toast: { type: Object, default: null }
  },
  emits: ['undo']
}
</script>

<style scoped>
.share-toast-enter-active {
  transition:
    opacity 200ms ease-out,
    transform 200ms ease-out;
}
.share-toast-leave-active {
  transition: opacity 140ms ease-in;
}
.share-toast-enter-from {
  opacity: 0;
  transform: translate(-50%, 8px);
}
.share-toast-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .share-toast-enter-active,
  .share-toast-leave-active {
    transition: none;
  }
}
</style>
