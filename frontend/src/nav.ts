/** Navigation of this app: pages in the sidebar and the drawer, and the main action. */
import { watchLogin } from '@/composables/useSpotifyLogin'
import { watchTotal } from '@/composables/useTotal'
import type { NavEntry } from '@/frames/sidebar/navEntry'

export const PAGES: NavEntry[] = [
  { label: 'nav.overview', icon: 'boxes', to: '/' },
  { label: 'nav.recent', icon: 'clock', to: '/recent' },
  { label: 'nav.cloud', icon: 'bubbles', to: '/cloud' },
  { label: 'nav.record', icon: 'record', to: '/record' },
  { label: 'nav.eras', icon: 'waves', to: '/eras' },
  { label: 'nav.genres', icon: 'tag', to: '/genres' },
]

/** Loads what the counts need, called once at the start. Also the place for `ui.notice` and `ui.navNote`. */
export function loadCounts(): void {
  watchLogin()
  watchTotal()
}

/** Accent button at the top of the sidebar, round button on phones. Null = the app has none. */
export const MAIN_ACTION: NavEntry | null = null
