import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useIdleTimeout } from './useIdleTimeout'

const FIVE_MINUTES = 5 * 60 * 1000

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useIdleTimeout', () => {
  it('fires after the idle time with no activity', () => {
    const onIdle = vi.fn()
    renderHook(() => useIdleTimeout(true, FIVE_MINUTES, onIdle))

    vi.advanceTimersByTime(FIVE_MINUTES - 1)
    expect(onIdle).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onIdle).toHaveBeenCalledOnce()
  })

  it('starts the wait again on activity', () => {
    const onIdle = vi.fn()
    renderHook(() => useIdleTimeout(true, FIVE_MINUTES, onIdle))

    vi.advanceTimersByTime(FIVE_MINUTES - 1000)
    window.dispatchEvent(new Event('pointerdown'))
    vi.advanceTimersByTime(FIVE_MINUTES - 1000)
    expect(onIdle).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(onIdle).toHaveBeenCalledOnce()
  })

  it('does nothing while inactive', () => {
    const onIdle = vi.fn()
    renderHook(() => useIdleTimeout(false, FIVE_MINUTES, onIdle))

    vi.advanceTimersByTime(FIVE_MINUTES * 2)
    expect(onIdle).not.toHaveBeenCalled()
  })
})
