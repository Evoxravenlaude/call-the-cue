/**
 * Standby / GO input handler.
 *
 * Two-step input (R2b.2):
 *   pointerdown / Space keydown  → Standby (cue light on)
 *   pointerup   / Space keyup   → GO
 *
 * Uses event.timeStamp (DOMHighResTimeStamp, same epoch as performance.now()).
 */

export interface InputCallbacks {
  onStandby(timeStamp: number): void
  onGo(timeStamp: number): void
}

export function attachInput(
  goBtn: HTMLElement,
  callbacks: InputCallbacks,
): () => void {
  let pointerDown = false
  let spaceDown = false

  function standby(ts: number): void {
    callbacks.onStandby(ts)
  }

  function go(ts: number): void {
    callbacks.onGo(ts)
  }

  // ── Pointer ──────────────────────────────────────────────────────────────
  function onPointerDown(e: PointerEvent): void {
    if (pointerDown) return
    pointerDown = true
    goBtn.setPointerCapture(e.pointerId)
    standby(e.timeStamp)
  }

  function onPointerUp(e: PointerEvent): void {
    if (!pointerDown) return
    pointerDown = false
    go(e.timeStamp)
  }

  function onPointerCancel(e: PointerEvent): void {
    if (!pointerDown) return
    pointerDown = false
    // Cancelled pointer still counts as a GO (best-effort).
    go(e.timeStamp)
  }

  goBtn.addEventListener('pointerdown', onPointerDown)
  goBtn.addEventListener('pointerup', onPointerUp)
  goBtn.addEventListener('pointercancel', onPointerCancel)

  // ── Keyboard (Space) ─────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent): void {
    if (e.code !== 'Space' || e.repeat || spaceDown) return
    e.preventDefault()
    spaceDown = true
    standby(e.timeStamp)
  }

  function onKeyUp(e: KeyboardEvent): void {
    if (e.code !== 'Space' || !spaceDown) return
    spaceDown = false
    go(e.timeStamp)
  }

  document.addEventListener('keydown', onKeyDown)
  document.addEventListener('keyup', onKeyUp)

  // Return cleanup function.
  return () => {
    goBtn.removeEventListener('pointerdown', onPointerDown)
    goBtn.removeEventListener('pointerup', onPointerUp)
    goBtn.removeEventListener('pointercancel', onPointerCancel)
    document.removeEventListener('keydown', onKeyDown)
    document.removeEventListener('keyup', onKeyUp)
  }
}
