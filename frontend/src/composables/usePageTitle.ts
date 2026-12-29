/**
 * Replaces the title of a screen (browser tab and phone header) once its data is known, e.g. on a
 * detail page. The override holds as long as the route path stays the same and the screen is
 * mounted. It is dropped when the getter returns nothing.
 *
 *   usePageTitle(() => book.value?.title)
 */
import { onScopeDispose, watch } from 'vue'
import { router, setTitleOverride, type TitleOverride } from '@/router'

export function usePageTitle(getter: () => string | null | undefined): void {
  let mine: TitleOverride | null = null
  watch(
    getter,
    (title) => {
      const next = title ? { path: router.currentRoute.value.path, title } : null
      setTitleOverride(mine, next)
      mine = next
    },
    { immediate: true },
  )
  onScopeDispose(() => {
    setTitleOverride(mine, null)
    mine = null
  })
}
