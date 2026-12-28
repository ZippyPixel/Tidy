import { onBeforeUnmount, onMounted, ref } from 'vue'
import { prefersReducedMotion } from '@/utils/astro'

/**
 * True once `el` has come into view, and from then on: a section reveals itself the first time
 * it is scrolled to. Without IntersectionObserver, or with reduced motion, it is true at once.
 */
export function useSeen(el, rootMargin = '0px 0px -18% 0px') {
  const seen = ref(false)
  let observer = null
  onMounted(() => {
    if (typeof IntersectionObserver === 'undefined' || prefersReducedMotion() || !el.value) {
      seen.value = true
      return
    }
    observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        seen.value = true
        observer.disconnect()
      },
      { rootMargin }
    )
    observer.observe(el.value)
  })
  onBeforeUnmount(() => observer?.disconnect())
  return seen
}

export default useSeen
