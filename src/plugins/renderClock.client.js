import useClockStore from '@/stores/clock'

// Hydration is over: from here on, every first render is at the real time (utils/renderClock).
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:suspense:resolve', () => {
    useClockStore(nuxtApp.$pinia).renderedAt = null
  })
})
