/**
 * Load / error / retry state for a screen or a section. Pass it to LoadState.vue.
 *
 * Only the latest call wins (stale answers are dropped), so callers can fire `run()` on every
 * parameter change without bookkeeping. `data` keeps the last good result while a reload runs.
 */
import { computed, ref, shallowRef, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import { ApiError, errorMessage } from '@/api/client'

export interface AsyncState<T> {
  data: ShallowRef<T | null>
  loading: Ref<boolean>
  /** Message of the last failed run in the person's language, else null. */
  error: ComputedRef<string | null>
  /** True after a 404, so screens can say "not found" instead of offering a retry. */
  notFound: ComputedRef<boolean>
  run: () => Promise<T | null>
}

export function useAsync<T>(
  fn: () => Promise<T>,
  options: { immediate?: boolean } = {},
): AsyncState<T> {
  const data = shallowRef<T | null>(null) as ShallowRef<T | null>
  const loading = ref(false)
  // The error, not its text: the text follows a change of the language.
  const failure = shallowRef<unknown>(null)
  let seq = 0

  async function run(): Promise<T | null> {
    const mine = ++seq
    loading.value = true
    failure.value = null
    try {
      const result = await fn()
      if (mine !== seq) return null
      data.value = result
      return result
    } catch (err) {
      if (mine !== seq) return null
      failure.value = err
      return null
    } finally {
      if (mine === seq) loading.value = false
    }
  }

  if (options.immediate !== false) void run()

  return {
    data,
    loading,
    error: computed(() => (failure.value ? errorMessage(failure.value) : null)),
    notFound: computed(() => failure.value instanceof ApiError && failure.value.isNotFound),
    run,
  }
}
