import { describe, expect, it } from 'vitest'
import { themeTokens } from '@/styles/testTokens'
import { accentTokens, contrast, readable, type AccentBase, type Theme } from './accent'
import { hsvToHex } from './colorWheel'

const GROUNDS = ['--bg', '--surface', '--surface-2'] as const
const tokens = (hex: string, theme: Theme) =>
  accentTokens(hex, theme, themeTokens[theme] as AccentBase)

/** The whole wheel, from black to full brightness. */
const colors = [0, 0.3, 0.6, 1].flatMap((v) =>
  [0, 0.5, 1].flatMap((s) => Array.from({ length: 24 }, (_, i) => hsvToHex({ h: i * 15, s, v }))),
)

describe('contrast', () => {
  it('follows WCAG', () => {
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21)
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })
})

describe('readable', () => {
  it('keeps a colour that is already readable', () => {
    expect(readable('#ff7a66', ['#0a0a0b'], 4.5)).toBe('#ff7a66')
  })

  it('goes lighter on dark and darker on light grounds', () => {
    expect(contrast(readable('#1a1aff', ['#141416'], 4.5), '#141416')).toBeGreaterThanOrEqual(4.5)
    expect(contrast(readable('#ffee00', ['#ffffff'], 4.5), '#ffffff')).toBeGreaterThanOrEqual(4.5)
    expect(readable('#000000', ['#0a0a0b'], 21)).toBe('#ffffff')
  })
})

describe.each(['dark', 'light'] as const)('accentTokens, %s theme', (theme) => {
  it('stays visible and readable for every colour of the wheel', () => {
    for (const hex of colors) {
      const own = tokens(hex, theme)
      const text = contrast(own['--on-accent'], own['--accent'])
      expect(text, `text on ${hex}`).toBeGreaterThanOrEqual(4.5)
      for (const ground of GROUNDS) {
        const on = themeTokens[theme][ground]!
        expect(contrast(own['--accent'], on), `${hex} on ${ground}`).toBeGreaterThanOrEqual(3)
        const ink = contrast(own['--accent-ink'], on)
        expect(ink, `ink of ${hex} on ${ground}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})

describe('accentTokens', () => {
  it('leaves a fitting colour alone and only darkens it for the light theme', () => {
    expect(tokens('#ff7a66', 'dark')['--accent']).toBe('#ff7a66')
    expect(tokens('#ff7a66', 'light')['--accent']).not.toBe('#ff7a66')
    expect(tokens('#ff7a66', 'light')['--on-accent']).toBe('#ffffff')
  })
})
