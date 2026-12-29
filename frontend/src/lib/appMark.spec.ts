import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { themeTokens } from '@/styles/testTokens'
import { contrast } from './accent'
import { faviconColor, faviconSvg } from './appMark'

describe('favicon', () => {
  it('is up to date in public/ (npm run favicon)', () => {
    const file = readFileSync('public/favicon.svg', 'utf8')
    expect(file).toBe(faviconSvg(themeTokens.dark['--accent']!))
  })

  it('stays visible on its dark tile, whatever accent was chosen', () => {
    expect(faviconColor('#a78bfa')).toBe('#a78bfa')
    for (const hex of ['#000000', '#101030', '#ffffff', themeTokens.dark['--accent']!]) {
      expect(contrast(faviconColor(hex), '#141416')).toBeGreaterThanOrEqual(3)
    }
  })
})
