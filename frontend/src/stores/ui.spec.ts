import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useUiStore } from './ui'

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
})
afterEach(() => void vi.useRealTimers())

describe('undo toast', () => {
  it('takes one change back', async () => {
    const ui = useUiStore()
    const step = vi.fn(() => true)
    ui.undoToast('„A“ gelöscht', step, 'deleted')
    expect(ui.toasts.map((toast) => toast.text)).toEqual(['„A“ gelöscht'])
    ui.toasts[0]!.action!.onClick()
    await vi.advanceTimersByTimeAsync(0)
    expect(step).toHaveBeenCalledOnce()
    expect(ui.toasts.map((toast) => toast.text)).toEqual(['Rückgängig gemacht'])
  })

  it('is shared by several in a row, newest back first', async () => {
    const ui = useUiStore()
    const order: number[] = []
    const step = (n: number) => async () => {
      await new Promise((resolve) => setTimeout(resolve, 10 * (4 - n)))
      order.push(n)
    }
    ui.undoToast('eins', step(1), 'deleted')
    await vi.advanceTimersByTimeAsync(6000)
    ui.undoToast('zwei', step(2), 'deleted')
    ui.undoToast('drei', step(3), 'deleted')
    expect(ui.toasts.map((toast) => toast.text)).toEqual(['3 gelöscht'])
    // The 8 seconds start again with every change.
    await vi.advanceTimersByTimeAsync(6000)
    expect(ui.toasts).toHaveLength(1)
    ui.toasts[0]!.action!.onClick()
    await vi.advanceTimersByTimeAsync(100)
    expect(order).toEqual([3, 2, 1])
  })

  it('names different kinds of changes together and ends after 8 seconds', async () => {
    const ui = useUiStore()
    ui.undoToast('gelöscht', () => true, 'deleted')
    ui.undoToast('fertig', () => true)
    ui.undoToast('gelöscht', () => true, 'deleted')
    expect(ui.toasts[0]!.text).toBe('3 Änderungen')
    await vi.advanceTimersByTimeAsync(8100)
    expect(ui.toasts).toEqual([])
    ui.undoToast('neu', () => true)
    expect(ui.toasts[0]!.text).toBe('neu')
  })

  it('does not claim success when a step failed', async () => {
    const ui = useUiStore()
    const other = vi.fn(() => true)
    ui.undoToast('eins', other)
    ui.undoToast('zwei', () => null)
    ui.toasts[0]!.action!.onClick()
    await vi.advanceTimersByTimeAsync(0)
    expect(other).toHaveBeenCalledOnce()
    expect(ui.toasts).toEqual([])
  })
})
