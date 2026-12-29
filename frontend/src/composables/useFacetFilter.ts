/**
 * Search, filters and sorting of a collection. The state is in the URL (`?q=…&genre=crime`), so a
 * reload and the back button keep it. Changes replace the address: "back" leaves the page instead of
 * undoing filter by filter. Pass the result to FilterView.vue.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQuery } from 'vue-router'
import { applyFacets, type FacetGroup, type Selection } from '@/lib/facets'
import { normalizeName } from '@/lib/text'
import { useDebounced } from './useDebounced'

export interface FacetFilterOptions<T> {
  groups: readonly FacetGroup<T>[]
  /** What the search looks through. */
  text: (item: T) => string
  /** Sortings by key; the first one is the default. */
  sorts: Record<string, (a: T, b: T) => number>
}

const listOf = (value: LocationQuery[string] | undefined) =>
  [value ?? []].flat().filter((v): v is string => !!v)

export function useFacetFilter<T>(source: () => readonly T[], options: FacetFilterOptions<T>) {
  const route = useRoute()
  const router = useRouter()
  const { path } = route
  const defaultSort = Object.keys(options.sorts)[0]!

  function read(query: LocationQuery) {
    const selection: Selection = Object.fromEntries(
      options.groups.map(({ key }) => [key, listOf(query[key])]),
    )
    const sort = listOf(query.sort)[0] ?? defaultSort
    return {
      text: listOf(query.q)[0] ?? '',
      sort: Object.hasOwn(options.sorts, sort) ? sort : defaultSort,
      selection,
    }
  }

  const state = ref(read(route.query))
  /** Follows the search field at once; the address follows a moment later. */
  const text = ref(state.value.text)
  const settledText = useDebounced(text, 250)

  watch(
    () => route.query,
    (query) => {
      if (route.path !== path) return
      state.value = read(query)
      if (state.value.text !== settledText.value.trim()) text.value = state.value.text
    },
  )

  function update(patch: Partial<ReturnType<typeof read>>) {
    state.value = { ...state.value, ...patch }
    const { text: q, sort, selection } = state.value
    const query = Object.entries({
      q,
      ...selection,
      sort: sort === defaultSort ? '' : sort,
    }).filter(([, value]) => value.length)
    void router.replace({
      path,
      query: Object.fromEntries(query.map(([k, v]) => [k, typeof v === 'string' ? v : [...v]])),
    })
  }

  watch(settledText, (value) => {
    // The person may have left the page in the meantime.
    if (route.path === path && value.trim() !== state.value.text) update({ text: value.trim() })
  })

  /** All words of the search, in any order. */
  const found = computed(() => {
    const words = normalizeName(text.value).split(' ').filter(Boolean)
    if (!words.length) return source()
    return source().filter((item) => {
      const haystack = normalizeName(options.text(item))
      return words.every((word) => haystack.includes(word))
    })
  })
  const result = computed(() => applyFacets(found.value, options.groups, state.value.selection))
  const items = computed(() => [...result.value.items].sort(options.sorts[state.value.sort]))
  const activeCount = computed(() =>
    Object.values(state.value.selection).reduce((n, values) => n + values.length, 0),
  )

  function clearText() {
    text.value = ''
    settledText.flush()
    update({ text: '' })
  }

  return {
    text: computed(() => text.value),
    setText: (value: string) => void (text.value = value),
    items,
    sort: computed(() => state.value.sort),
    facets: computed(() => result.value.facets),
    /** Selected options, without the search. */
    activeCount,
    filtered: computed(() => activeCount.value > 0 || !!text.value.trim()),
    toggle(key: string, value: string) {
      const current = state.value.selection[key] ?? []
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value]
      update({ selection: { ...state.value.selection, [key]: next } })
    },
    setSort: (sort: string) => update({ sort }),
    clearText,
    /** Drops everything that narrows the list; the sorting stays. */
    reset() {
      text.value = ''
      settledText.flush()
      update({ text: '', selection: {} })
    },
  }
}

export type FacetFilter<T> = ReturnType<typeof useFacetFilter<T>>
/** Without the items: what the filter components need. */
export type FilterControls = Omit<FacetFilter<unknown>, 'items'>
