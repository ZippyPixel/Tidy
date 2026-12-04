import { onBeforeUnmount, onMounted, watch } from 'vue'
import useLocationStore from '@/stores/location'

/** while the guidance is open, re-read the permission this often (SPEC §7) */
export const POLL_MS = 2000

/**
 * Keeps stores/location `permission` in step with the browser (design/location-permission
 * SPEC §7). Mount it once (app.vue). Never prompts: it only reads the Permissions API.
 *
 * - `change` events on the PermissionStatus, all the time;
 * - while the guidance is open, also a re-read on window focus, on the tab becoming
 *   visible, and every POLL_MS, because Safari does not always fire `change`.
 *
 * Without a Permissions API it does nothing; errors from getCurrentPosition (code 1)
 * still tell the store it is blocked.
 */
export function useGeoPermission(store = useLocationStore()) {
  let status = null
  let poll = null
  let stopped = false

  const recheck = () => store.recheck()
  const onVisible = () => {
    if (document.visibilityState === 'visible') recheck()
  }

  function startWatching() {
    if (poll) return
    window.addEventListener('focus', recheck)
    document.addEventListener('visibilitychange', onVisible)
    poll = setInterval(recheck, POLL_MS)
  }

  function stopWatching() {
    if (!poll) return
    window.removeEventListener('focus', recheck)
    document.removeEventListener('visibilitychange', onVisible)
    clearInterval(poll)
    poll = null
  }

  async function start() {
    store.hydrateSession()
    let state = null
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      try {
        status = await navigator.permissions.query({ name: 'geolocation' })
        if (stopped) return
        status.onchange = () => store.applyPermission(status.state)
        state = status.state
      } catch {
        status = null
      }
    }
    await store.checkPermission(state)
  }

  const stopGuideWatch = watch(
    () => store.guide.open,
    (open) => (open ? startWatching() : stopWatching()),
    { immediate: false }
  )

  onMounted(start)
  onBeforeUnmount(() => {
    stopped = true
    stopWatching()
    stopGuideWatch()
    if (status) status.onchange = null
  })

  return { recheck, startWatching, stopWatching }
}
