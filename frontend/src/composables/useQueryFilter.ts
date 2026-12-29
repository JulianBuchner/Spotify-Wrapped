/**
 * The few filters of a whole page (FilterBar.vue), kept in the URL (`?period=days30&genre=crime`),
 * so a reload and the back button keep them. Changes replace the address: "back" leaves the page.
 *
 *   const filter = useQueryFilter({ period: 'months12', genre: '' })
 *   <select v-model="filter.values.genre" …>
 *
 * Anybody can write anything into the address, so check a value before you use it.
 */
import { computed, onBeforeUnmount, reactive, watch } from 'vue'
import { useRoute, useRouter, type LocationQuery } from 'vue-router'
import { debounce } from '@/lib/debounce'

export function useQueryFilter<K extends string>(defaults: Record<K, string>) {
  const route = useRoute()
  const router = useRouter()
  const { path } = route
  const keys = Object.keys(defaults) as K[]

  const read = (query: LocationQuery) =>
    Object.fromEntries(keys.map((key) => [key, [query[key]].flat()[0] ?? defaults[key]])) as Record<
      K,
      string
    >

  const values = reactive(read(route.query)) as Record<K, string>
  /** Only what differs from the standard. */
  const address = computed(() =>
    Object.fromEntries(
      keys.filter((key) => values[key] !== defaults[key]).map((key) => [key, values[key]]),
    ),
  )

  let written = ''
  // Browsers limit how often the address may change, a search would do it with every letter.
  const write = debounce(() => {
    if (route.path !== path) return
    written = JSON.stringify(address.value)
    void router.replace({ path, query: address.value })
  }, 250)
  watch(address, write)
  watch(
    () => route.query,
    (query) => {
      if (route.path === path && JSON.stringify(query) !== written)
        Object.assign(values, read(query))
    },
  )
  onBeforeUnmount(write.cancel)

  return {
    values,
    changed: computed(() => Object.keys(address.value).length > 0),
    reset: () => void Object.assign(values, defaults),
  }
}
