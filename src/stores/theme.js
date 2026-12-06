import { defineStore } from 'pinia'
import { nextTick } from 'vue'
import { THEME_COLOR, THEME_COOKIE_KEY, writePreferenceCookie } from '@/utils/preferences'

// How long <html class="theme-transition"> stays on after a toggle (the fallback path).
// Must cover --theme-transition-duration in assets/style.css, which is what animates.
export const THEME_TRANSITION_MS = 300
export const THEME_TRANSITION_CLASS = 'theme-transition'

let transitionTimer = null

// The switch itself, on <html>, right now. plugins/preferences.js drives the same class
// through useHead, but unhead writes the DOM in a setTimeout after Vue re-renders, so
// waiting for it let the settings switch, the toolbar colour and the page flip on
// different frames. useHead later writes the same values, which changes nothing.
function applyTheme(isDark) {
  const root = document.documentElement
  root.classList.toggle('dark', isDark)
  const color = THEME_COLOR[isDark ? 'dark' : 'light']
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', color)
  })
}

function reducedMotion() {
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

// Fallback for browsers without view transitions: every element cross-fades its
// colours on one clock (assets/style.css). Leaving transitions off the rest of the
// time keeps hovers instant and chart repaints from dragging.
function startCssTransition() {
  const root = document.documentElement
  clearTimeout(transitionTimer)
  root.classList.add(THEME_TRANSITION_CLASS)
  transitionTimer = setTimeout(() => {
    root.classList.remove(THEME_TRANSITION_CLASS)
    transitionTimer = null
  }, THEME_TRANSITION_MS)
}

const useThemeStore = defineStore('theme', {
  state: () => ({
    isDark: false
  }),

  actions: {
    // called once by plugins/preferences.js, before the app renders
    setInitialTheme(isDark) {
      this.isDark = isDark
    },

    toggleTheme() {
      const isDark = !this.isDark
      writePreferenceCookie(THEME_COOKIE_KEY, isDark ? 'dark' : 'light')

      if (typeof document === 'undefined') {
        this.isDark = isDark
        return
      }

      const flip = () => {
        this.isDark = isDark
        applyTheme(isDark)
      }

      if (reducedMotion()) {
        flip()
        return
      }

      // View transitions snapshot the page before and after and cross-fade the two as
      // single images, so every pixel changes together: gradients, SVG stops, canvas
      // and images included, and nothing is restyled per element on the way.
      if (typeof document.startViewTransition === 'function') {
        document.startViewTransition(async () => {
          flip()
          // let Vue render what depends on isDark (the settings switch) into the
          // "after" snapshot
          await nextTick()
        })
        return
      }

      startCssTransition()
      flip()
    }
  }
})

export default useThemeStore
