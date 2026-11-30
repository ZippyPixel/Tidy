import { defineStore } from 'pinia'
import { GRIDS, presetLayout, putPlaceBack } from '@/utils/share/shareGrid'
import { MOMENT_IDS } from '@/utils/share/shareContent'

// The share page's card, kept for the visit (memory only, no cookie) so a peek back at the
// dashboard doesn't lose the edits. `layouts` holds one layout per size (story, post, square,
// sticker) once that size is edited; until then the size shows the moment's preset. A share
// button for a different moment starts over from that moment's presets.
export default defineStore('share', {
  state: () => ({
    moment: 'today',
    /** { [size]: [{ id, x, y }] } for the sizes edited so far */
    layouts: {},
    look: 'sky',
    format: 'story',
    ink: 'white',
    /** 'city' | 'region' | 'off' */
    place: 'city',
    link: true
  }),
  getters: {
    /** the layout a size shows: its own once edited, else the preset; Location off drops the place */
    layoutFor: (state) => (key) => {
      const layout = state.layouts[key] || presetLayout(state.moment, key)
      return state.place === 'off' ? layout.filter((o) => o.id !== 'place') : layout
    }
  },
  actions: {
    /** the page opened for a moment: a new moment starts over, the same one keeps the edits */
    start(moment) {
      const m = MOMENT_IDS.includes(moment) ? moment : 'today'
      if (m === this.moment) return
      this.moment = m
      this.layouts = {}
    },
    setLayout(key, layout) {
      this.layouts = { ...this.layouts, [key]: layout }
    },
    /** Location: Off takes the place off every layout; back on puts it at (0, 0) or the first free spot */
    setPlace(place) {
      if (place === this.place) return
      const wasOff = this.place === 'off'
      this.place = place
      const next = {}
      for (const [key, layout] of Object.entries(this.layouts)) {
        if (!layout) continue
        if (place === 'off') next[key] = layout.filter((o) => o.id !== 'place')
        else if (wasOff) next[key] = putPlaceBack(layout, GRIDS[key])
        else next[key] = layout
      }
      this.layouts = next
    }
  }
})
