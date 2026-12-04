import useClockStore from '@/stores/clock'

/**
 * "Now" for a first render that shows the time ("Rises in 8h 52m", the sun's dot, "Rest of
 * today"). The server stamps one instant per request and the client hydrates at that same
 * instant, so a minute that turns over in between can't change the markup (a hydration
 * mismatch). Anything mounted afterwards gets the real time. Components still move to
 * Date.now() in mounted(), after hydration.
 */
export function renderNow(server = import.meta.server) {
  let clock
  try {
    clock = useClockStore()
  } catch {
    // no Pinia (plain unit tests)
    return Date.now()
  }
  if (server) return (clock.renderedAt ??= Date.now())
  return clock.renderedAt ?? Date.now()
}

export default renderNow
