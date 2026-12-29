/**
 * The router: history mode under the base path of the app (`import.meta.env.BASE_URL`), titles and the
 * way back. The routes are in src/routes.ts.
 *
 * Open sheets and the drawer own history entries (./overlays.ts), so the back gesture closes them
 * first; every push and every change of screen closes them before navigating.
 */
import { computed, shallowRef, watch } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { APP } from '@shared/app'
import { t, type MessageKey } from '@/i18n'
import { routes } from '@/routes'
import {
  closeOverlays,
  dropStaleOverlayEntries,
  installOverlayHistory,
  overlaysAfterNavigation,
} from './overlays'

declare module 'vue-router' {
  interface RouteMeta {
    /** Title in the browser tab and in the phone header. */
    title?: MessageKey
    /** Parent path of a subpage; the header shows a back button instead of the menu button. */
    back?: string
    /** No round button: the screen has its own actions at the bottom. */
    noFab?: boolean
    /** Narrow, centred page (`.page-narrow`): the back button starts with its column. */
    narrow?: boolean
  }
}

/** Waits until lists have loaded and the page is tall enough to restore the position. */
function waitForHeight(top: number, timeoutMs = 1500): Promise<void> {
  const start = performance.now()
  return new Promise((resolve) => {
    const check = () => {
      const tallEnough = document.documentElement.scrollHeight >= top + window.innerHeight
      if (tallEnough || performance.now() - start > timeoutMs) resolve()
      else requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  })
}

const history = createWebHistory(import.meta.env.BASE_URL)
installOverlayHistory(
  history,
  () => router.currentRoute.value.fullPath,
  () => undefined,
)

export const router = createRouter({
  history,
  scrollBehavior(to, from, saved) {
    if (saved) return waitForHeight(saved.top ?? 0).then(() => saved)
    // Same screen, other query (filters, search term in the URL): stay put.
    if (from.matched.length && to.path === from.path) return false
    return { top: 0 }
  },
  routes,
})

/* ---- Title --------------------------------------------------------------------------- */

/** Title set by a screen (`usePageTitle`), valid for one route path. */
export interface TitleOverride {
  path: string
  title: string
}

const titleOverride = shallowRef<TitleOverride | null>(null)

/** Title of the screen: the override (same path) or the route's `meta.title`. */
export const screenTitle = computed(() => {
  const { path, meta } = router.currentRoute.value
  if (titleOverride.value?.path === path) return titleOverride.value.title
  return meta.title ? t(meta.title) : ''
})

/** Replaces the override `prev` by `next`; `next = null` drops it only if `prev` is still active. */
export function setTitleOverride(prev: TitleOverride | null, next: TitleOverride | null): void {
  if (next || titleOverride.value === prev) titleOverride.value = next
}

watch(screenTitle, (title) => (document.title = title ? `${title} · ${APP.name}` : APP.name), {
  flush: 'sync',
})

/* ---- Navigation ------------------------------------------------------------------------ */

// A new history entry first closes the open overlays and pops their entries
// (RouterLink without `replace` calls router.push as well).
const pushRaw = router.push
router.push = ((to) => closeOverlays().then(() => pushRaw(to))) as typeof router.push

router.beforeEach(async (to, from) => {
  // Leaving the screen (also by replace): no overlay entry may stay behind.
  if (to.path !== from.path) await closeOverlays()
  return true
})

void router
  .isReady()
  .then(dropStaleOverlayEntries)
  .catch(() => undefined)

router.afterEach((to, from, failure) => {
  if (!failure) overlaysAfterNavigation(to.path !== from.path)
})

/** One step back when the previous entry is in the app, else to `fallback`. */
export async function goBack(fallback: string): Promise<void> {
  // Pop open overlay entries first, so history.state is the screen's own entry.
  await closeOverlays()
  // vue-router keeps the previous in-app path in history.state.back.
  const state = window.history.state as { back?: string | null } | null
  if (state?.back) router.back()
  else await router.replace(fallback)
}

// A lazy view chunk that fails to load (stale tab after a rebuild, dev-server restart) would
// leave a blank page: load the target URL fresh instead, once per target.
router.onError((err, to) => {
  const message = err instanceof Error ? err.message : String(err)
  if (
    !/dynamically imported module|Importing a module script failed|Loading chunk/i.test(message)
  ) {
    return
  }
  const key = `${APP.storagePrefix}reload:${to.fullPath}`
  try {
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
  } catch {
    return // no storage: better a blank page than a reload loop
  }
  window.location.assign(router.resolve(to).href)
})
