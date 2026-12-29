import type { IconNode } from './components/ui/icons'

/**
 * The mark of this app, drawn once and used in the app and in the browser tab. 24 px grid, 2 px line,
 * like the icons (src/components/ui/icons.ts). After a change run `npm run favicon`.
 */
export const APP_MARK: IconNode[] = [
  { tag: 'path', attrs: { d: 'M3 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0' } },
]
