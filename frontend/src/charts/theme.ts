/**
 * Chart colours and fonts from the CSS tokens (src/styles/tokens.css), so the charts follow the
 * light/dark theme without any colour value in code. `useChart` reads them at the start and
 * after every theme change.
 *
 * Tokens may be `color-mix()` expressions, which canvas libraries cannot parse; every colour is
 * therefore resolved through the browser into an `rgba(r, g, b, a)` string first.
 */

const COLOR_TOKENS = {
  text: '--text',
  /** Axis labels. */
  muted: '--muted',
  /** What the chart stands on, a box or the page: the gap between touching areas. */
  ground: '--ground',
  /** Baseline. */
  border: '--border-strong',
  /** Grid lines. */
  divider: '--divider',
  accent: '--accent',
  /** Row under the pointer. */
  hover: '--divider',
  tooltipBg: '--toast-bg',
  tooltipText: '--toast-text',
  series1: '--series-1',
  series2: '--series-2',
  series3: '--series-3',
  series4: '--series-4',
  series5: '--series-5',
  series6: '--series-6',
  series7: '--series-7',
  series8: '--series-8',
  series9: '--series-9',
  series10: '--series-10',
  series11: '--series-11',
  series12: '--series-12',
  series13: '--series-13',
  series14: '--series-14',
  series15: '--series-15',
  seriesRest: '--series-rest',
  /** Text on a colour, the same in both themes. */
  lightText: '--glass-text',
  darkText: '--viewer-bg',
  heat0: '--heat-0',
  heat1: '--heat-1',
  heat2: '--heat-2',
  heat3: '--heat-3',
  heat4: '--heat-4',
} as const

export type ChartTheme = Record<keyof typeof COLOR_TOKENS, string> & {
  font: string
}

let ctx: CanvasRenderingContext2D | null | undefined

/** Any CSS colour (incl. oklab) → `rgba(r, g, b, a)` by painting one pixel. */
function toRgba(css: string): string {
  if (ctx === undefined) {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    ctx = canvas.getContext('2d', { willReadFrequently: true })
  }
  if (!ctx || !css) return css
  ctx.clearRect(0, 0, 1, 1)
  ctx.fillStyle = css
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  return `rgba(${r}, ${g}, ${b}, ${Math.round((a! / 255) * 1000) / 1000})`
}

/** CSS colours with var() and color-mix(), as they are at this element. */
export function resolveColors(el: HTMLElement, colors: readonly string[]): string[] {
  const probe = document.createElement('span')
  probe.style.display = 'none'
  el.appendChild(probe)
  const style = getComputedStyle(probe)
  const resolved = colors.map((color) => {
    probe.style.color = color
    return toRgba(style.color)
  })
  probe.remove()
  return resolved
}

/** `el` is the element of the chart, because `--ground` depends on where it stands. */
export function readChartTheme(el: HTMLElement): ChartTheme {
  const keys = Object.keys(COLOR_TOKENS) as (keyof typeof COLOR_TOKENS)[]
  const values = resolveColors(
    el,
    keys.map((key) => `var(${COLOR_TOKENS[key]})`),
  )
  const colors = Object.fromEntries(keys.map((key, i) => [key, values[i]!])) as Record<
    keyof typeof COLOR_TOKENS,
    string
  >
  return {
    ...colors,
    font: getComputedStyle(el).getPropertyValue('--font-body').trim() || 'sans-serif',
  }
}

/** Light or dark text, whichever is easier to read on this colour. */
export function textOn(t: ChartTheme, color: string): string {
  const [r, g, b] = (color.match(/[\d.]+/g) ?? []).map((n) => (Number(n) / 255) ** 2.2)
  const luminance = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  return luminance > 0.2 ? t.darkText : t.lightText
}
