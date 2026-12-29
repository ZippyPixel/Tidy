// The Sun & Moon page's time controls are one object in three places (sky/TimeDock):
//   dock   in the hero, part of the page
//   small  a pill at the foot of the screen, once the page has moved on
//   open   full size at the foot of the screen, for as long as it is being used
// This is when it goes where, and the shape it has on the way. No DOM here.

/** a docked bar further below the screen than this isn't there to be seen at the top */
const NEARLY_IN_VIEW = 64
/** scrolling this far from where it was opened means moving on, not a twitch of the trackpad */
export const MOVED_ON = 32

const clamp01 = (x) => Math.max(0, Math.min(1, x))
const lerp = (a, b, f) => a + (b - a) * f

/**
 * The scroll positions at which the bar leaves its dock and comes back to it. Not the same one, or
 * it would flicker between the two when the page rests there.
 *
 * On wide screens the bar is at the foot of the first screen already, so it shrinks where it is as
 * soon as the page moves. Where it sits further down it stays usable until it nears the top.
 *
 * @param top     the dock's distance from the top of the page
 * @param height  the bar's height
 * @param view    the screen's height
 */
export function dockLimits({ top, height, view }) {
  const below = top + height - view
  if (below <= NEARLY_IN_VIEW) {
    const leave = Math.max(48, below + 48)
    return { leave, back: leave - 24 }
  }
  const leave = top - view * 0.24
  return { leave, back: leave - 40 }
}

/**
 * Where the bar belongs now.
 * @param mode    where it is
 * @param scroll  the page's scroll position
 * @param opened  the scroll position it was opened at
 * @param held    in use in a way that scrolling must not interrupt
 */
export function dockMode({ mode, scroll, limits, opened = scroll, held = false }) {
  if (held) return mode
  if (mode === 'dock') return scroll > limits.leave ? 'small' : 'dock'
  if (scroll < limits.back) return 'dock'
  if (mode === 'open' && Math.abs(scroll - opened) > MOVED_ON) return 'small'
  return mode
}

/** quick to change size, unhurried to travel */
const easeSize = (p) => 1 - (1 - p) ** 3
const easeMove = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2)

/**
 * The shape `p` of the way (0–1) from one to another: { cx, bottom, w, h, r, pad }, px. The foot
 * and the middle travel, and the size changes round them, so a bar already at the foot of the
 * screen shrinks in place. `pad` is the room above the contents.
 */
export function dockShape(from, to, p) {
  const move = easeMove(clamp01(p))
  const size = easeSize(clamp01(p))
  const h = lerp(from.h, to.h, size)
  return {
    cx: lerp(from.cx, to.cx, move),
    bottom: lerp(from.bottom, to.bottom, move),
    w: lerp(from.w, to.w, size),
    h,
    r: Math.min(h / 2, lerp(from.r, to.r, size)),
    pad: lerp(from.pad, to.pad, size)
  }
}

/**
 * How the two contents show for a "bigness" of 0 (small) to 1: the big one is gone before it is
 * too small to read, and the small one comes in after it, so they are never both legible at once.
 */
export const bigOpacity = (b) => clamp01((b - 0.45) / 0.45)
export const smallOpacity = (b) => clamp01((0.4 - b) / 0.35)

/**
 * How much what is in both contents (the day and its arrows) is still in the big one's place, 0–1.
 * It stays with the big one until that has faded, or it would cross the controls beside it.
 */
export function bigPlace(b) {
  const f = clamp01(b / 0.6)
  return f * f * (3 - 2 * f)
}
