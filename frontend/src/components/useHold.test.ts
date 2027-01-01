import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createHoldRepeat } from './useHold'

describe('createHoldRepeat', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('fires once on a single tap and leaves no timer', () => {
    const fire = vi.fn()
    const hold = createHoldRepeat()

    hold.press(1, fire)
    hold.release(1)

    expect(fire).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(fire).toHaveBeenCalledTimes(1)
  })

  it('repeats after 420 ms, accelerates to a 55 ms floor, and stops on release', () => {
    const fire = vi.fn()
    const hold = createHoldRepeat()

    hold.press(1, fire)
    expect(fire).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(419)
    expect(fire).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(fire).toHaveBeenCalledTimes(2)

    // Next gap is 420 * 0.7 = 294 ms.
    vi.advanceTimersByTime(293)
    expect(fire).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(1)
    expect(fire).toHaveBeenCalledTimes(3)

    // Long enough to reach the floor; from then on it fires every 55 ms.
    vi.advanceTimersByTime(5000)
    const count = fire.mock.calls.length
    vi.advanceTimersByTime(55)
    expect(fire).toHaveBeenCalledTimes(count + 1)

    hold.release(1)
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(fire).toHaveBeenCalledTimes(count + 1)
  })

  it('counts every one of ten rapid taps and leaves no timer', () => {
    const fire = vi.fn()
    const hold = createHoldRepeat()

    for (let i = 0; i < 10; i++) {
      hold.press(1, fire)
      vi.advanceTimersByTime(30)
      hold.release(1)
      vi.advanceTimersByTime(30)
    }

    expect(fire).toHaveBeenCalledTimes(10)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not orphan a chain when a re-tap arrives before the release', () => {
    const fire = vi.fn()
    const hold = createHoldRepeat()

    // Browsers reuse pointerIds; the second down lands before the first up.
    hold.press(1, fire)
    hold.press(1, fire)
    hold.release(1)

    expect(fire).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(fire).toHaveBeenCalledTimes(2)
  })

  it('keeps one chain for two overlapping pointers and stops once both lift', () => {
    const fire = vi.fn()
    const hold = createHoldRepeat()

    hold.press(1, fire)
    vi.advanceTimersByTime(200)
    hold.press(2, fire)
    expect(fire).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(1)

    // The second press restarted the chain, so the next repeat is 420 ms after
    // it, not a second chain firing on the first finger's schedule.
    vi.advanceTimersByTime(419)
    expect(fire).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(1)
    expect(fire).toHaveBeenCalledTimes(3)

    // Lifting the non-owning finger does not stop the owner's repeat.
    hold.release(1)
    expect(vi.getTimerCount()).toBe(1)

    hold.release(2)
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(fire).toHaveBeenCalledTimes(3)
  })

  it('leaves no timer when the owner lifts before the other pointer', () => {
    const fire = vi.fn()
    const hold = createHoldRepeat()

    hold.press(1, fire)
    hold.press(2, fire)
    hold.release(2)
    hold.release(1)

    expect(vi.getTimerCount()).toBe(0)
  })

  it('stops when the owning pointer is cancelled (useHold routes pointercancel to release)', () => {
    const fire = vi.fn()
    const hold = createHoldRepeat()

    hold.press(7, fire)
    vi.advanceTimersByTime(1000)
    const count = fire.mock.calls.length
    hold.release(7)

    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(fire).toHaveBeenCalledTimes(count)
  })

  it('stops a held repeat on dispose regardless of owner', () => {
    const fire = vi.fn()
    const hold = createHoldRepeat()

    hold.press(3, fire)
    hold.dispose()

    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(fire).toHaveBeenCalledTimes(1)
  })
})
