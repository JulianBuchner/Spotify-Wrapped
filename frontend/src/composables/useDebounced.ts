/**
 * A debounced copy of a value: follows `source` once it has been still for
 * `ms` (default 300 ms).
 *
 *   const query = ref('')
 *   const debouncedQuery = useDebounced(query)          // 300 ms
 *   const results = useAsync(() => search(debouncedQuery.value), { immediate: false })
 *   watch(debouncedQuery, () => results.run())
 *
 * `flush()` applies the current value at once (e.g. on Enter).
 */
import { onBeforeUnmount, ref, watch, type Ref, type WatchSource } from 'vue'

export function useDebounced<T>(
  source: WatchSource<T>,
  ms = 300,
): Readonly<Ref<T>> & { flush: () => void } {
  const read = (): T => (typeof source === 'function' ? (source as () => T)() : source.value)
  const value = ref(read()) as Ref<T>
  let timer: ReturnType<typeof setTimeout> | null = null

  function clear() {
    if (timer) clearTimeout(timer)
    timer = null
  }

  watch(source, (next) => {
    clear()
    timer = setTimeout(() => {
      timer = null
      value.value = next
    }, ms)
  })

  onBeforeUnmount(clear)

  return Object.assign(value, {
    flush() {
      clear()
      value.value = read()
    },
  })
}
