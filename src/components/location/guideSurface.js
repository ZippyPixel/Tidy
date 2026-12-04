import { mapActions, mapState } from 'pinia'
import useLocationStore from '@/stores/location'
import { detectBrowser, guideFor } from '@/utils/geoPermission'

// where focus goes back to when the guidance closes, by what opened it (SPEC §3, §4, §7)
const RETURN_TO = {
  settings: '[data-precise-switch]',
  header: '[data-locate-button]',
  tides: '[data-use-precise]'
}

/** the visible match (the header has one locate button per breakpoint) */
function visible(selector) {
  return [...document.querySelectorAll(selector)].find((el) => el.getClientRects().length > 0)
}

/**
 * Shared by the desktop coach mark and the phone sheet: the store's guide, which
 * browser's steps to show, and focus going back to what opened it.
 */
export default {
  computed: {
    ...mapState(useLocationStore, { storeGuide: 'guide' }),
    open() {
      return this.storeGuide.open
    },
    success() {
      return this.storeGuide.phase === 'success'
    },
    browser() {
      if (typeof navigator === 'undefined') return 'other'
      return detectBrowser(navigator.userAgent, navigator.maxTouchPoints > 1)
    },
    guide() {
      return guideFor(this.browser)
    }
  },
  methods: {
    ...mapActions(useLocationStore, { closeGuide: 'closeGuide' }),
    close() {
      if (this.open) this.closeGuide()
    },
    rememberOpener() {
      // not reactive on purpose: a DOM element
      const active = typeof document !== 'undefined' ? document.activeElement : null
      this.opener = active && active !== document.body ? active : null
    },
    returnFocus() {
      if (typeof document === 'undefined') return
      const selector = RETURN_TO[this.storeGuide.source]
      const target = (this.opener?.isConnected && this.opener) || (selector && visible(selector))
      target?.focus?.({ preventScroll: true })
      this.opener = null
    }
  }
}
