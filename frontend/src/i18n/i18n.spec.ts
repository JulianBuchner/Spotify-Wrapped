import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ERROR_CODES, FIELD_ERRORS } from '@shared/base'
import { appDe, de } from './de'
import { en } from './en'
import { formatDate, formatMonth, formatNumber, formatPercent } from './format'
import { locale, t } from '.'

afterEach(() => {
  locale.value = 'de'
})

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort()

describe('language files', () => {
  it('have the same keys in the same order', () => {
    expect(Object.keys(en)).toEqual(Object.keys(de))
  })

  it('use the same values in both languages', () => {
    for (const [key, text] of Object.entries(de)) {
      expect(placeholders(en[key as keyof typeof de]), key).toEqual(placeholders(text))
      expect(text.trim(), key).not.toBe('')
    }
  })

  it('have a sentence for every error code of the server', () => {
    for (const code of ERROR_CODES) expect(de).toHaveProperty([`error.${code}`])
    for (const code of FIELD_ERRORS) expect(de).toHaveProperty([`fieldError.${code}`])
  })

  it('contain no text of this app that nobody uses', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(ts|vue)$/.test(f) && !/i18n\/(shared\.)?(de|en)\.ts$/.test(f))
      .map((f) => readFileSync(join('src', f), 'utf8'))
      .join('\n')
    const unused = Object.keys(appDe).filter((key) => {
      const [group, name] = key.split('.') as [string, string]
      // Whole key, plural key without its form, or a key put together from a code.
      return ![`'${key}'`, `'${group}.${name}'`, `\`${group}.\${`].some((s) => files.includes(s))
    })
    expect(unused).toEqual([])
  })
})

describe('t', () => {
  it('follows the language and fills in values', () => {
    expect(t('filter.remove', { name: 'A {x} $1' })).toBe('Filter A {x} $1 entfernen')
    locale.value = 'en'
    expect(t('nav.hub')).toBe(en['nav.hub'])
  })
})

describe('formats', () => {
  it('follow the language', () => {
    expect(formatNumber(1234.5, 1)).toBe('1.234,5')
    expect(formatDate('2026-12-03')).toBe('03.12.2026')
    expect(formatMonth('2026-12', true)).toBe('Dezember 2026')
    locale.value = 'en'
    expect(formatNumber(1234.5, 1)).toBe('1,234.5')
    expect(formatDate('2026-12-03')).toBe('03/12/2026')
    expect(formatMonth('2026-12')).toBe('Dec')
    expect(formatPercent(0.42)).toBe('42%')
  })
})
