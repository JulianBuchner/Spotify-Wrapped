/**
 * Everything the pages load. Aggregations take a moment, so answers are kept for a while: going back
 * to a page does not ask again (the backend has its own cache behind that).
 */
import { computed, watch, type Ref } from 'vue'
import { useAsync } from '@/composables/useAsync'
import { api } from './client'

export type Params = Record<string, string | number | undefined>

/** Path with its query. Empty values are left out. */
export function query(path: string, params: Params = {}): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `${path}?${text}` : path
}

/** How often a page that shows new plays looks for them. */
export const REFRESH_MS = 60_000

export const KEEP_MS = 60_000
/** Megabytes for the whole history. */
export const KEEP_POINTS_MS = 300_000
const kept = new Map<string, { at: number; answer: Promise<unknown> }>()

function get<T>(path: string): Promise<T> {
  const ms = path.startsWith('/history/') ? KEEP_POINTS_MS : KEEP_MS
  const now = Date.now()
  for (const [key, { at }] of kept) if (now - at > KEEP_POINTS_MS) kept.delete(key)
  const hit = kept.get(path)
  if (hit && now - hit.at < ms) return hit.answer as Promise<T>
  const answer = api.get<{ data: T }>(path).then(({ data }) => data)
  kept.set(path, { at: now, answer })
  answer.catch(() => kept.delete(path))
  return answer
}

/**
 * The data of one box. It loads again when its path changes, the old values stay until then (`busy`).
 * After an error they go, because they belong to another filter.
 *
 *   const summary = useData<StatsSummary>(() => query('/stats/summary', filter.params.value))
 *
 * `context` is what one has to know to read the values, like their unit or the length of a step.
 * `shown` has it as it was when the values on the page were asked for: the filter is already ahead.
 */
export function useData<T, Context = undefined>(
  path: () => string | null,
  context: () => Context = () => undefined as Context,
) {
  const result = useAsync(
    async () => {
      const asked = context()
      return { values: await get<T>(path()!), context: asked }
    },
    { immediate: false },
  )
  async function load() {
    if (path()) await result.run()
    if (!path() || result.error.value) result.data.value = null
  }
  watch(path, load, { immediate: true })
  return {
    data: computed(() => result.data.value?.values ?? null),
    shown: computed(() => result.data.value?.context ?? context()),
    error: result.error,
    ready: computed(() => result.data.value !== null),
    busy: computed(() => result.loading.value && result.data.value !== null),
    /** Also the first time, for a tile that has no placeholder of its own. */
    loading: computed(() => result.loading.value),
    load,
  }
}

/** The part of `useData` that a box needs (DataBox.vue). */
export interface DataState {
  error: Readonly<Ref<string | null>>
  ready: Readonly<Ref<boolean>>
  busy: Readonly<Ref<boolean>>
  load: () => Promise<unknown>
}
