// @vitest-environment jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { useFieldAutosave } from './useFieldAutosave'

const setup = (onPatch, initialProps) =>
  renderHook((payload) => useFieldAutosave(payload, onPatch), { initialProps })

const pause = () => act(() => vi.advanceTimersByTimeAsync(600))

describe('useFieldAutosave', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('sends only what changed, once per pause', async () => {
    const onPatch = vi.fn().mockResolvedValue()
    const { rerender } = setup(onPatch, { a: 1, b: 1 })
    await pause()
    expect(onPatch).not.toHaveBeenCalled()
    rerender({ a: 2, b: 1 })
    rerender({ a: 3, b: 1 })
    await pause()
    expect(onPatch.mock.calls).toEqual([[{ a: 3 }]])
  })

  it('waits while the form has an error', async () => {
    const onPatch = vi.fn().mockResolvedValue()
    const { rerender } = setup(onPatch, { a: 1 })
    rerender(null)
    await pause()
    expect(onPatch).not.toHaveBeenCalled()
    rerender({ a: 2 })
    await pause()
    expect(onPatch.mock.calls).toEqual([[{ a: 2 }]])
  })

  it('saves at once when the panel closes', () => {
    const onPatch = vi.fn().mockResolvedValue()
    const { rerender, unmount } = setup(onPatch, { a: 1 })
    rerender({ a: 2 })
    unmount()
    expect(onPatch.mock.calls).toEqual([[{ a: 2 }]])
  })

  it('sends a failed change again with the next one', async () => {
    const onPatch = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue()
    const { rerender } = setup(onPatch, { a: 1, b: 1 })
    rerender({ a: 2, b: 1 })
    await pause()
    rerender({ a: 2, b: 2 })
    await pause()
    expect(onPatch.mock.calls).toEqual([[{ a: 2 }], [{ a: 2, b: 2 }]])
  })
})
