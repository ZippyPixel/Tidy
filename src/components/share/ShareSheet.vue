<template>
  <!-- Phones: Widgets or Settings in the app's Drawer, over the card. The card keeps its size;
       the overlay is lighter than the app default so changes stay visible behind it. Only the
       grip drags the sheet (handleOnly), so holding and dragging a tile never moves it. Back,
       Done, a swipe down on the grip or a tap on the dimmed card closes it. -->
  <Drawer :open="open" handle-only @update:open="!$event && requestClose()">
    <DrawerContent
      handle-only
      overlay-class="bg-[hsl(220_30%_6%/0.3)]"
      class="h-[clamp(340px,58dvh,520px)] max-h-none"
      @escape-key-down="$emit('escape', $event)"
    >
      <div class="flex h-12 flex-none items-center justify-between gap-2 border-b pl-5 pr-3">
        <DrawerTitle class="text-base font-semibold leading-[22px]">{{ title }}</DrawerTitle>
        <DrawerDescription class="sr-only">{{ description }}</DrawerDescription>
        <button
          type="button"
          class="h-9 rounded-full px-2.5 text-[15px] font-semibold text-primary outline-ring focus-visible:outline focus-visible:outline-2"
          @click="requestClose"
        >
          {{ $t('share.page.done') }}
        </button>
      </div>
      <div class="tidy-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3.5">
        <slot />
      </div>
    </DrawerContent>
  </Drawer>
</template>

<script>
import { DrawerDescription, DrawerTitle } from 'vaul-vue'
import { Drawer, DrawerContent } from '@/components/ui/drawer'
import backToClose from '@/mixins/backToClose'

export default {
  name: 'ShareSheet',
  components: { Drawer, DrawerContent, DrawerTitle, DrawerDescription },
  mixins: [backToClose],
  props: {
    open: { type: Boolean, default: false },
    title: { type: String, required: true },
    description: { type: String, default: '' }
  },
  emits: ['close', 'escape'],
  data() {
    // this surface only exists on phones (backToClose reads isMd)
    return { isMd: false, historyKey: 'tidyShareSheet' }
  }
}
</script>
