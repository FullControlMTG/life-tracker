import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

const FIRST_REPEAT_MS = 420
const MIN_REPEAT_MS = 55
const ACCELERATION = 0.7

export interface HoldRepeat {
  // Fires now, then repeats until the same pointer is released.
  press(pointerId: number, fire: () => void): void
  // Stops the repeat only when pointerId owns it, so lifting another finger is a no-op.
  release(pointerId: number): void
  // Stops unconditionally, e.g. on unmount.
  dispose(): void
}

// The timer logic behind useHold, free of React and the DOM so it can be tested
// with fake timers. At most one repeat chain exists, owned by the pointer that
// started it. A new press stops the old chain first, so a fast re-tap or a second
// finger can never orphan a timer (PWS-277). Taps are deliberately not debounced:
// every press fires once immediately.
export function createHoldRepeat(): HoldRepeat {
  let timer: ReturnType<typeof setTimeout> | null = null
  let owner: number | null = null

  const stop = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
    owner = null
  }

  const press = (pointerId: number, fire: () => void) => {
    stop()
    owner = pointerId
    fire()

    let delay = FIRST_REPEAT_MS
    const tick = () => {
      fire()
      delay = Math.max(MIN_REPEAT_MS, delay * ACCELERATION)
      timer = setTimeout(tick, delay)
    }
    timer = setTimeout(tick, delay)
  }

  const release = (pointerId: number) => {
    if (pointerId === owner) stop()
  }

  return { press, release, dispose: stop }
}

// Press-and-hold repeat for the life buttons: fires once on press, then
// accelerates while held. One pointer-event code path covers mouse and touch.
export function useHold(onFire: () => void) {
  // Latest-callback ref, updated after commit so the handlers below stay stable
  // across renders without capturing a stale onFire.
  const fire = useRef(onFire)
  useEffect(() => {
    fire.current = onFire
  }, [onFire])

  const [hold] = useState(createHoldRepeat)
  useEffect(() => () => hold.dispose(), [hold])

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      e.preventDefault()
      e.currentTarget.setPointerCapture?.(e.pointerId)
      hold.press(e.pointerId, () => fire.current())
    },
    [hold],
  )
  const onPointerEnd = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => hold.release(e.pointerId),
    [hold],
  )

  return {
    onPointerDown,
    onPointerUp: onPointerEnd,
    onPointerCancel: onPointerEnd,
    onLostPointerCapture: onPointerEnd,
  }
}
