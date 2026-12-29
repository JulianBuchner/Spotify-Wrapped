import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** Reactive media query, e.g. `useMediaQuery('(min-width: 1024px)')`. */
export function useMediaQuery(query: string): Ref<boolean> {
  const mql = typeof matchMedia === 'function' ? matchMedia(query) : null
  const matches = ref(mql?.matches ?? false)
  const onChange = (e: MediaQueryListEvent) => (matches.value = e.matches)
  onMounted(() => mql?.addEventListener('change', onChange))
  onBeforeUnmount(() => mql?.removeEventListener('change', onChange))
  return matches
}

/** ≥ 1024 px: sidebar instead of the drawer. */
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)')
/** ≥ 640 px: sheets become centred dialogs. */
export const useIsTablet = () => useMediaQuery('(min-width: 640px)')
export const useHasHover = () => useMediaQuery('(hover: hover)')
