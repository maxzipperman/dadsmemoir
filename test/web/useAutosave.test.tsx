import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useAutosave } from '../../src/web/ui/useAutosave'

describe('useAutosave', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('saves once 1500ms after a change and clears the local draft', async () => {
    const save = vi.fn(async () => {})
    const { rerender, result } = renderHook(({ v }) => useAutosave('k1', v, save), { initialProps: { v: 'a' } })
    rerender({ v: 'ab' })
    expect(localStorage.getItem('draft:k1')).toBe('ab')
    await act(async () => { vi.advanceTimersByTime(1499) })
    expect(save).not.toHaveBeenCalled()
    await act(async () => { vi.advanceTimersByTime(1) })
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith('ab')
    expect(result.current.status).toBe('saved')
    expect(localStorage.getItem('draft:k1')).toBeNull()
  })

  it('goes offline and keeps the draft when saving fails', async () => {
    const save = vi.fn(async () => { throw new Error('net') })
    const { rerender, result } = renderHook(({ v }) => useAutosave('k2', v, save), { initialProps: { v: '' } })
    rerender({ v: 'hello' })
    await act(async () => { vi.advanceTimersByTime(1500) })
    expect(result.current.status).toBe('offline')
    expect(localStorage.getItem('draft:k2')).toBe('hello')
  })

  it('offers a stored draft that differs from the server value', () => {
    localStorage.setItem('draft:k3', 'unsaved words')
    const { result } = renderHook(() => useAutosave('k3', 'server words', async () => {}))
    expect(result.current.restored).toBe('unsaved words')
  })
})
