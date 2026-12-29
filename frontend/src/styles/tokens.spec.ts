/** Every text pair needs a contrast of 4.5:1. */
import { describe, expect, it } from 'vitest'
import { contrast, mix } from '@/lib/accent'
import { themeTokens } from './testTokens'

const PAIRS: [text: string, ground: string][] = [
  ['--on-accent', '--accent'],
  ['--on-danger', '--danger'],
  ['--on-warning', '--warning'],
  ['--on-success', '--success'],
  ['--text', '--bg'],
  ['--text-2', '--bg'],
  ['--text-2', '--surface'],
  ['--muted', '--bg'],
  ['--muted', '--surface'],
  ['--muted', '--surface-2'],
  ['--accent-ink', '--bg'],
  ['--accent-ink', '--surface'],
  ['--danger-ink', '--bg'],
  ['--danger-ink', '--surface'],
  ['--warning-ink', '--surface'],
  ['--success-ink', '--surface'],
  ['--toast-text', '--toast-bg'],
]

describe.each(Object.entries(themeTokens))('%s theme', (_name, tokens) => {
  it.each(PAIRS)('%s on %s is readable', (text, ground) => {
    expect(contrast(tokens[text]!, tokens[ground]!)).toBeGreaterThanOrEqual(4.5)
  })

  // Largest share in the `-soft` tokens.
  it.each(['danger', 'warning', 'success'])('%s text is readable on its tinted ground', (state) => {
    for (const below of ['--bg', '--surface']) {
      const ground = mix(tokens[below]!, tokens[`--${state}`]!, 0.2)
      expect(contrast(tokens[`--${state}-ink`]!, ground)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
