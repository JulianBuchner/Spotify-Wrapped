/** Matching of names on the client (suggestions, search). */

/** Matching key: lower case, diacritics removed, ß → ss, punctuation stripped, whitespace collapsed. */
export function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}
