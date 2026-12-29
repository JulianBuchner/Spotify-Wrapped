/** `#rrggbb` in lower case: the only form that is stored. */
export const isHexColor = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value)

/** Typed colour → stored form: with or without `#`, three or six digits. Null = no colour. */
export function parseHexColor(text: string): string | null {
  const digits = text.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{3}$/.test(digits)) return `#${[...digits].map((d) => d + d).join('')}`
  return /^[0-9a-f]{6}$/.test(digits) ? `#${digits}` : null
}
