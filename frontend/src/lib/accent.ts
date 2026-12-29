/**
 * Own accent colour. It overrides the accent tokens of tokens.css on <html>; tones that tokens.css
 * mixes from --accent follow by themselves. Without a choice nothing is overridden.
 *
 * One colour serves both themes, so each theme moves it towards white or black just as far as it
 * needs to stay visible on its grounds.
 */
import { channels, toHex } from './colorWheel.ts'

export type Theme = 'dark' | 'light'

/** Contrast of --accent on the grounds. Light: enough for white text on it, like the standard. */
const MIN_CONTRAST: Record<Theme, number> = { dark: 3, light: 4.5 }
const TEXT_CONTRAST = 4.5
/** Share of the accent in tinted grounds (--accent-soft), rounded up. */
const TINT = 0.2

const GROUNDS = ['--bg', '--surface', '--surface-2'] as const
const BASE = ['--accent', ...GROUNDS, '--viewer-bg'] as const
/** Tokens of tokens.css the calculation starts from. */
export type AccentBase = Record<(typeof BASE)[number], string>

const TOKENS = ['--accent', '--on-accent', '--accent-ink', '--glass-accent'] as const
export type AccentTokens = Record<(typeof TOKENS)[number], string>

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((n) => {
    const c = n / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** `share` of `b` in `a`. */
export function mix(a: string, b: string, share: number): string {
  const other = channels(b)
  return toHex(channels(a).map((n, i) => n + (other[i]! - n) * share))
}

/** `hex`, moved away from the grounds until its contrast to each of them reaches `min`. */
export function readable(hex: string, grounds: readonly string[], min: number): string {
  // Above this luminance black stands out more than white.
  const target = luminance(grounds[0]!) > 0.179 ? '#000000' : '#ffffff'
  for (let share = 0; share < 1; share += 0.02) {
    const color = mix(hex, target, share)
    if (grounds.every((ground) => contrast(color, ground) >= min)) return color
  }
  return target
}

export function accentTokens(hex: string, theme: Theme, base: AccentBase): AccentTokens {
  const grounds = GROUNDS.map((token) => base[token])
  const accent = readable(hex, grounds, MIN_CONTRAST[theme])
  const tinted = grounds.map((ground) => mix(ground, accent, TINT))
  return {
    '--accent': accent,
    '--on-accent':
      contrast('#ffffff', accent) >= TEXT_CONTRAST
        ? '#ffffff'
        : readable(mix(accent, '#000000', 0.85), [accent], TEXT_CONTRAST),
    '--accent-ink': readable(accent, [...grounds, ...tinted], TEXT_CONTRAST),
    // The heart on a picture sits on a dark disc in both themes.
    '--glass-accent': readable(hex, [base['--viewer-bg']], 6),
  }
}

/* ---- Page ------------------------------------------------------------------------ */

const baseByTheme = new Map<Theme, AccentBase>()

/** Reads the tokens of the active theme; only right while nothing is overridden. */
function readBase(): AccentBase {
  // The probe turns every notation (a build may shorten them) into rgb(r, g, b).
  const probe = document.createElement('span')
  probe.style.display = 'none'
  document.documentElement.append(probe)
  const style = getComputedStyle(probe)
  const base = Object.fromEntries(
    BASE.map((token) => {
      probe.style.color = `var(${token})`
      return [token, toHex(style.color.match(/\d+/g)!.slice(0, 3).map(Number))]
    }),
  ) as AccentBase
  probe.remove()
  return base
}

/** Call after `data-theme` is set; null = the standard of accent.css. */
export function applyAccent(hex: string | null, theme: Theme): void {
  const { style } = document.documentElement
  for (const token of TOKENS) style.removeProperty(token)
  if (!baseByTheme.has(theme)) baseByTheme.set(theme, readBase())
  if (!hex) return
  const tokens = accentTokens(hex, theme, baseByTheme.get(theme)!)
  for (const token of TOKENS) style.setProperty(token, tokens[token])
}

/** The standard accent of the theme: where the colour wheel starts. */
export function standardAccent(theme: Theme): string {
  return baseByTheme.get(theme)!['--accent']
}

/** The accent as the theme shows it; differs from `hex` when the theme had to shift it. */
export function shownAccent(hex: string, theme: Theme): string {
  return accentTokens(hex, theme, baseByTheme.get(theme)!)['--accent']
}
