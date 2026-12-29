/**
 * Runs a write request with the shared behaviour:
 * - offline: error toast, nothing is sent
 * - success: optional success toast
 * - error: error toast, unless `onError` returns true (handled, e.g. field errors shown inline
 *   from `err.details`)
 * - a second call while one is running is ignored (`busy`), so a double click sends nothing twice. A
 *   list whose rows store on their own needs `parallel`, otherwise quick taps get lost.
 *
 *   const { busy, run } = useMutation()              // for a list: useMutation({ parallel: true })
 *   const book = await run(() => books.create(fields), { success: t('common.saved') })
 */
import { computed, ref } from 'vue'
import { errorMessage } from '@/api/client'
import { t } from '@/i18n'
import { useUiStore } from '@/stores/ui'

export interface MutationOptions {
  /** Success toast text. */
  success?: string
  /** Return true when the error was handled (no toast). */
  onError?: (err: unknown) => boolean | void
}

export function useMutation({ parallel = false } = {}) {
  const ui = useUiStore()
  const running = ref(0)
  const busy = computed(() => running.value > 0)

  async function run<T>(fn: () => Promise<T>, options: MutationOptions = {}): Promise<T | null> {
    if (!ui.online) {
      ui.toast(t('error.offline'), { kind: 'error' })
      return null
    }
    if (busy.value && !parallel) return null
    running.value++
    try {
      const result = await fn()
      if (options.success) ui.toast(options.success, { kind: 'success' })
      // A 204 resolves with undefined: report success as `true` so callers can test it.
      return (result === undefined ? true : result) as T
    } catch (err) {
      if (options.onError?.(err) === true) return null
      ui.toast(errorMessage(err), { kind: 'error' })
      return null
    } finally {
      running.value--
    }
  }

  return { busy, run }
}
