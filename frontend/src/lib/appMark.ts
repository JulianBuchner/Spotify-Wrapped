/**
 * The favicon: the mark of the app (src/mark.ts) in the accent colour on a dark tile. In the app it is
 * the other way round, a dark mark on a tile in the accent colour (AppMark.vue).
 */
import { APP_MARK } from '../mark.ts'
import { readable } from './accent.ts'

/** Dark in both themes: the mark stands out more in the tab. */
const TILE = '#141416'

/** The favicon as SVG. The line is a bit thicker than in the app because the tab shows 16 px. */
export function faviconSvg(color: string): string {
  const shapes = APP_MARK.map(({ tag, attrs }) => {
    const list = Object.entries(attrs).map(([key, value]) => `${key}="${value}"`)
    return `    <${tag} ${list.join(' ')}/>`
  })
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
    `  <rect width="64" height="64" rx="15" fill="${TILE}"/>`,
    `  <g transform="translate(10 10) scale(1.8333)" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">`,
    ...shapes,
    '  </g>',
    '</svg>',
    '',
  ].join('\n')
}

/** Accent colour → colour of the mark on the dark tile, whatever theme is active. */
export const faviconColor = (accent: string) => readable(accent, [TILE], 3)

/** Null = the standard accent, whose favicon is the file in public/ (`npm run favicon`). */
export const faviconUrl = (accent: string | null) =>
  accent
    ? `data:image/svg+xml,${encodeURIComponent(faviconSvg(faviconColor(accent)))}`
    : `${import.meta.env.BASE_URL}favicon.svg`

export function applyFavicon(accent: string | null): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (link) link.href = faviconUrl(accent)
}
