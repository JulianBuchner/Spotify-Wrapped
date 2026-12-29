/**
 * "First the window, then the page": every open sheet and the nav drawer own one history entry on top of
 * the screen's entry, with the same URL and `state.overlay = depth`. The
 * browser / OS back gesture pops that entry and closes the overlay instead
 * of leaving the screen; closing by UI (X, Esc, backdrop, "Fertig") pops the
 * entry again with `history.go(-n)`.
 *
 * The router never sees these pops: the html5 history's `listen` is wrapped
 * and every popstate that stays on the same screen (same URL, or the overlay
 * range above the screen's entry) is swallowed. So closing a sheet neither
 * re-runs guards and watchers (no re-fetch) nor scrollBehavior (no jump).
 * A query `replace` while a sheet is open (e.g. the title page dropping `?log=1`
 * while the sheet is open) rewrites only the overlay entry; when it is popped, the screen
 * entry gets the router's current URL.
 *
 * Opening and closing are reconciled once per tick (microtask), so a sheet
 * that replaces another in the same click ("⋯" menu → confirm sheet) simply
 * takes over its entry. Pushes and pops are serialised: history.go() is
 * asynchronous, so a new entry is pushed only after a pending pop has
 * arrived, and `closeOverlays()` (awaited before every router.push and every
 * navigation to another path, see router/index.ts) resolves once all
 * overlay entries are gone – otherwise a pending pop would remove the entry
 * the router is about to push.
 *
 *   const release = openOverlay(() => emit('close'))   // when it opens
 *   release()                                           // when it closes by UI
 */
import type { RouterHistory } from 'vue-router'

interface Overlay {
  /** Back gesture: close the overlay (its entry is already gone). */
  onBack: () => void
}

/** The parts of vue-router's history state used here, plus our marker. */
interface EntryState {
  position?: number
  back?: string | null
  overlay?: number
}

const POP_TIMEOUT_MS = 1000

/** Open overlays, bottom to top. */
const stack: Overlay[] = []
/** Overlay entries above the screen entry (as far as we know). */
let entries = 0
/** `history.state.position` of the screen entry below the overlays. */
let basePosition = 0
/** history.go() calls whose popstate has not arrived yet. */
let pendingPops = 0
let waiters: Array<() => void> = []

let routerHistory: RouterHistory | null = null
let currentFullPath: () => string = () => ''
let afterPop: () => void = () => undefined

function entryState(): EntryState | null {
  return typeof window === 'undefined' ? null : (window.history.state as EntryState | null)
}

function depthOf(state: EntryState | null): number {
  return typeof state?.overlay === 'number' && state.overlay > 0 ? state.overlay : 0
}

/** Takes the current entry as reference (it may be an overlay entry left over, e.g. after a reload). */
function adopt(): void {
  const state = entryState()
  if (typeof state?.position !== 'number') return
  const depth = depthOf(state)
  basePosition = state.position - depth
  entries = depth
}

function settle(): void {
  if (pendingPops > 0 || entries !== stack.length) return
  const done = waiters
  waiters = []
  for (const resolve of done) resolve()
}

/** Brings the overlay entries in line with the open overlays (one step at a time). */
function sync(): void {
  const history = routerHistory
  if (!history || pendingPops > 0) return
  if (entries === 0) adopt()
  if (entries < stack.length) {
    while (entries < stack.length) {
      entries++
      history.push(history.location, { overlay: entries })
    }
  } else if (entries > stack.length) {
    const steps = entries - stack.length
    entries = stack.length
    pendingPops++
    window.history.go(-steps)
  }
  settle()
}

let syncQueued = false

/** Runs sync() after the current tick (after all watchers of a Vue flush). */
function scheduleSync(): void {
  if (syncQueued) return
  syncQueued = true
  queueMicrotask(() => {
    syncQueued = false
    sync()
  })
}

/**
 * The browser is on another entry already: forgets the overlay entries without touching the history.
 * With another path the overlays stay for now. A form with unsaved input may refuse the navigation;
 * if nobody does, `closeOverlays()` follows before it (router/index.ts).
 */
function reset(otherPath: boolean): void {
  entries = 0
  pendingPops = 0
  if (otherPath) return
  const open = stack.splice(0).reverse()
  for (const overlay of open) overlay.onBack()
  settle()
}

/** Returns true when the popstate stays on the current screen and must not reach the router. */
function onPop(to: string, from: string): boolean {
  const state = entryState()
  const depth = depthOf(state)
  const tracked = entries > 0 || pendingPops > 0 || stack.length > 0
  const sameScreen =
    tracked && typeof state?.position === 'number' && state.position - depth === basePosition
  if (to !== from && !sameScreen) {
    // A real navigation (e.g. several steps back at once): the router takes over.
    if (tracked) reset(to.split(/[?#]/)[0] !== from.split(/[?#]/)[0])
    return false
  }
  const expected = pendingPops > 0
  if (expected) pendingPops--
  if (sameScreen) entries = depth
  else adopt()
  // Back gesture: close what is above the entry we landed on.
  if (!expected) while (stack.length > entries) stack.pop()!.onBack()
  // A query replace while the overlay was open rewrote only the overlay entry.
  const current = currentFullPath()
  if (routerHistory && current && to !== current) routerHistory.replace(current)
  sync()
  afterPop()
  return true
}

/**
 * Wraps the router history (call before createRouter). `fullPath` returns the
 * router's current location, `onPopped` runs after a swallowed pop.
 */
export function installOverlayHistory(
  history: RouterHistory,
  fullPath: () => string,
  onPopped: () => void,
): void {
  routerHistory = history
  currentFullPath = fullPath
  afterPop = onPopped
  const listen = history.listen.bind(history)
  history.listen = (callback) =>
    listen((to, from, info) => {
      if (!onPop(to, from)) callback(to, from, info)
    })
}

/**
 * Registers an opened overlay; call the returned function when it closes by UI. `depth`: its place in
 * the stack, for one that stays open after the back gesture.
 */
export function openOverlay(onBack: () => void, depth = stack.length): () => void {
  const overlay: Overlay = { onBack }
  stack.splice(depth, 0, overlay)
  scheduleSync()
  return () => {
    const index = stack.indexOf(overlay)
    if (index < 0) return
    stack.splice(index, 1)
    scheduleSync()
  }
}

/** Closes every overlay and resolves once their history entries are gone. */
export function closeOverlays(): Promise<void> {
  if (!stack.length && !entries && !pendingPops) return Promise.resolve()
  for (const overlay of stack.splice(0).reverse()) overlay.onBack()
  sync()
  if (!pendingPops && entries === stack.length) return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      resolve()
    }
    // A pop that never arrives must not block navigation forever.
    const timer = setTimeout(() => {
      waiters = waiters.filter((w) => w !== done)
      pendingPops = 0
      entries = stack.length
      resolve()
    }, POP_TIMEOUT_MS)
    waiters.push(done)
  })
}

/**
 * After every navigation: a push that did not go through router.push (or a
 * replace that changed the screen) leaves overlay entries behind – forget them.
 */
export function overlaysAfterNavigation(pathChanged: boolean): void {
  if (!entries && !stack.length) return
  const state = entryState()
  if (pathChanged || state?.position !== basePosition + entries) {
    stack.length = 0
    entries = 0
    pendingPops = 0
    settle()
  }
}

/** After a reload with a sheet open the page starts on its (now stale) overlay entry: pop it. */
export function dropStaleOverlayEntries(): void {
  if (!stack.length && !entries && !pendingPops) sync()
}

/** How many overlays are open. */
export const overlayCount = () => stack.length

/** Place of the current screen in the history, the same with and without open overlays. */
export function screenPosition(): number {
  const state = entryState()
  return (state?.position ?? 0) - depthOf(state)
}

/** True while the current entry is an overlay entry (its `back` points at its own screen). */
export function isOverlayEntry(): boolean {
  return depthOf(entryState()) > 0
}
