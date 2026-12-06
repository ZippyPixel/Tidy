import { defineStore } from 'pinia'

// The instant the server rendered the page at (utils/renderClock). Pinia carries it to the
// client, which renders its first frame at the same instant; plugins/renderClock.client.js
// clears it once hydration is over.
export default defineStore('clock', {
  state: () => ({ renderedAt: null })
})
