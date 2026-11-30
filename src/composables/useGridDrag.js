import { onBeforeUnmount, shallowRef } from 'vue'
import { SIZE, placeWithPush } from '@/utils/share/shareGrid'

// The share card's press / drag / drop controller (design/TidyShare, README "Editing").
//
//   idle ─press widget─▶ pressed ─move ≥ 6 px─▶ dragging ─release─▶ dropped | refused
//     ▲                     │                     │          └─over trash─▶ removed
//     └────── release ◀─────┘ (a tap)             └─Escape / pointercancel─▶ idle
//   idle ─press tile─▶ (mouse: move ≥ 6 px | touch: hold 380 ms, < 10 px) ─▶ dragging
//
// Once a press starts, pointer listeners go on `document`, with a non-passive touchmove (so a
// drag never scrolls) and a capture-phase keydown on window, so Escape lets go of a drag before
// a drawer sees it. The card's rect is read on every move, so a resize mid-drag stays right.
// The preview is always computed from the layout as it was when the drag started, so widgets
// that slid aside slide back when the pointer moves on. Pure rules live in utils/share/shareGrid.

export const DRAG_SLOP_PX = 6
export const HOLD_MS = 380
export const HOLD_SLOP_PX = 10
/** a click this soon after a drop is the drop's own click, not a tap */
export const CLICK_GUARD_MS = 400
const TRASH_RADIUS_PX = 46
const TRASH_FROM_BOTTOM_PX = 36

/**
 * Where a drag is, from the pointer, the card's rect and the grid. Pure, so it is tested
 * without a DOM. `base` is the layout when the drag started (the dragged widget left out when
 * it comes from the tray); `origin` its old cell, for the swap.
 */
export function dragAt({ meta, pointer, rect, G, base, origin }) {
  const [w, h] = SIZE[meta.id]
  const k = rect.width / 360 || 1
  const ux = (pointer.x - rect.left) / k
  const uy = (pointer.y - rect.top) / k
  const left = ux - meta.gx
  const top = uy - meta.gy
  const over = ux > -16 && uy > -16 && ux < 376 && uy < rect.height / k + 16
  const trash =
    meta.from === 'card' &&
    Math.hypot(
      pointer.x - (rect.left + rect.width / 2),
      pointer.y - (rect.top + rect.height - TRASH_FROM_BOTTOM_PX)
    ) < TRASH_RADIUS_PX
  const cx = Math.max(0, Math.min(G.cols - w, Math.round((left - G.x0) / G.cw)))
  const cy = Math.max(0, Math.min(G.rows - h, Math.round((top - G.y0) / G.ch)))
  // recompute the push only when the cell (or over / trash) changes
  const same =
    meta.preview !== undefined &&
    meta.cx === cx &&
    meta.cy === cy &&
    meta.over === over &&
    meta.trash === trash
  const preview = same
    ? meta.preview
    : over && !trash
    ? placeWithPush(base, meta.id, cx, cy, G, origin)
    : null
  return { ...meta, left, top, over, trash, cx, cy, ok: !!preview, preview }
}

/**
 * @param {object} o
 * @param {() => Element|null} o.cardEl the card's box (360 units wide on screen)
 * @param {() => object} o.grid the grid now (shareGrid GRIDS[key])
 * @param {() => Array} o.layout the layout now
 * @param {(drag) => void} o.onStart a drag began (close a drawer for a tile, drop the toast)
 * @param {(drag) => void} o.onDrop the pointer let go of a drag
 * @param {() => void} [o.onCancel] Escape or pointercancel let go of a drag
 */
export default function useGridDrag(o) {
  const drag = shallowRef(null)
  let press = null
  let base = []
  let origin = null
  let suppressedAt = 0

  const doc = () => (typeof document === 'undefined' ? null : document)

  function compute(meta) {
    const el = o.cardEl()
    if (!el || !press) return meta
    return dragAt({
      meta,
      pointer: { x: press.lx, y: press.ly },
      rect: el.getBoundingClientRect(),
      G: o.grid(),
      base,
      origin
    })
  }

  function begin() {
    const p = press
    const el = o.cardEl()
    if (!p || !el) return
    const G = o.grid()
    const layout = o.layout()
    const [w, h] = SIZE[p.id]
    const r = el.getBoundingClientRect()
    const k = r.width / 360 || 1
    // the grab offset in card units: the widget moves with the finger
    let gx = (w * G.cw) / 2
    let gy = (h * G.ch) / 2
    origin = null
    if (p.kind === 'card') {
      const it = layout.find((x) => x.id === p.id)
      if (!it) return
      gx = (p.x - r.left) / k - (G.x0 + it.x * G.cw)
      gy = (p.y - r.top) / k - (G.y0 + it.y * G.ch)
      origin = { x: it.x, y: it.y }
    }
    base = p.kind === 'card' ? layout : layout.filter((x) => x.id !== p.id)
    try {
      navigator.vibrate?.(8)
    } catch {
      // no haptics here
    }
    drag.value = { ...compute({ id: p.id, from: p.kind, gx, gy }), px: p.lx, py: p.ly }
    o.onStart?.(drag.value)
  }

  function onMove(e) {
    const p = press
    if (!p) return
    p.lx = e.clientX
    p.ly = e.clientY
    if (!drag.value) {
      const d = Math.hypot(p.lx - p.x, p.ly - p.y)
      if (p.kind === 'tray' && p.touch) {
        // on touch a tile waits for its hold; moving first is a scroll
        if (d > HOLD_SLOP_PX) end()
        return
      }
      if (d >= DRAG_SLOP_PX) begin()
      return
    }
    e.preventDefault?.()
    drag.value = { ...compute(drag.value), px: p.lx, py: p.ly }
  }

  function onUp() {
    const d = drag.value
    end()
    if (!d) return
    suppressedAt = Date.now()
    drag.value = null
    o.onDrop(d)
  }

  function cancel() {
    const had = !!drag.value
    end()
    if (had) {
      drag.value = null
      o.onCancel?.()
    }
  }

  function onTouchMove(e) {
    if (drag.value && e.cancelable) e.preventDefault()
  }

  function onEscape(e) {
    if (e.key !== 'Escape' || !press) return
    e.preventDefault()
    e.stopPropagation()
    cancel()
  }

  function end() {
    if (press?.timer) clearTimeout(press.timer)
    press = null
    const d = doc()
    if (!d) return
    d.removeEventListener('pointermove', onMove)
    d.removeEventListener('pointerup', onUp)
    d.removeEventListener('pointercancel', cancel)
    d.removeEventListener('touchmove', onTouchMove)
    window.removeEventListener('keydown', onEscape, true)
  }

  function listen() {
    const d = doc()
    d.addEventListener('pointermove', onMove, { passive: false })
    d.addEventListener('pointerup', onUp)
    d.addEventListener('pointercancel', cancel)
    d.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('keydown', onEscape, true)
  }

  /** a press on a widget on the card */
  function pressWidget(e, id) {
    if ((e.button && e.button > 0) || press || !doc()) return
    const touch = !!e.pointerType && e.pointerType !== 'mouse'
    press = { kind: 'card', id, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, touch }
    // no text selection or native drag from a mouse press
    if (!touch) e.preventDefault()
    listen()
  }

  /** a press on a tray tile: a mouse drags after 6 px, a finger after holding still for 380 ms */
  function pressTile(e, id) {
    if ((e.button && e.button > 0) || press || !doc()) return
    if (e.currentTarget?.disabled) return
    const touch = !!e.pointerType && e.pointerType !== 'mouse'
    press = { kind: 'tray', id, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, touch }
    if (touch) {
      press.timer = setTimeout(() => {
        if (press && !drag.value) begin()
      }, HOLD_MS)
    }
    listen()
  }

  /** the click that follows a drop is not a tap */
  const clickSuppressed = () => Date.now() - suppressedAt < CLICK_GUARD_MS

  onBeforeUnmount(end)

  return { drag, pressWidget, pressTile, cancel, clickSuppressed, isPressing: () => !!press }
}
