import { afterEach, describe, expect, it } from 'vitest'
import { locale, t } from '@/i18n'
import { appDe } from '@/i18n/de'
import type { AppInfo } from '@shared/types'
import { ruleValues, span, TOPICS } from './info'

const INFO: AppInfo = {
  rules: {
    ...{ pollMs: 15_000, restartAfterMs: 30_000, fullPlaySlackMs: 20_000, gapAfterMs: 300_000 },
    ...{ recentLimit: 50, loginDays: 180, skipMs: 30_000, sessionGapMs: 1_200_000 },
    ...{ earwormDays: 7, forgottenDays: 30, wearOutMinPlays: 8, fullYearShare: 0.1 },
    ...{ genreGroups: 18, broadGroups: 8, artistOverrides: 40, enrichMs: 600_000 },
    ...{ cacheMs: 60_000, longCacheMs: 900_000, pointsCacheMs: 300_000 },
    startTimesSince: '2026-05-29',
  },
  status: {
    ...{ recording: true, lastPollAt: null, lastPlay: null, recovered: null },
    login: { loginExpired: false, since: null, expiresAt: null },
  },
  sources: {
    api: { plays: 32_235, first: '2025-12-31T15:00:06Z', last: '2026-12-31T15:18:31Z' },
  },
  playlistsSince: '2026-07-19T10:51:52Z',
}
const texts = Object.entries(appDe).filter(([key]) => key.startsWith('rule.'))

afterEach(() => {
  locale.value = 'de'
})

describe('the rules', () => {
  it('each stand in exactly one box', () => {
    const inTexts = texts.flatMap(([key]) => /^rule\.(\w+)\.name$/.exec(key)?.[1] ?? [])
    expect(TOPICS.flatMap(({ rules }) => [...rules]).sort()).toEqual(inTexts.sort())
  })

  it('have a value for every gap, and no value is left over', () => {
    const gaps = new Set(texts.flatMap(([, text]) => text.match(/(?<=\{)\w+(?=\})/g) ?? []))
    expect(Object.keys(ruleValues(INFO, 0.86)).sort()).toEqual([...gaps].sort())
  })

  it('show the numbers of the backend in the language of the person', () => {
    const values = ruleValues(INFO, 0.8635)
    expect(t('rule.poll.value', values)).toBe('alle 15 s')
    expect(t('rule.coverage.value', values)).toMatch(/^86\s%$/)
    expect(t('rule.api.value', values)).toBe('32.235 Streams')
    expect(t('rule.live.value', values)).toBe('nach bis zu 2 min')
    expect(t('rule.large.text', values)).toContain('bis zu 10 min')
    locale.value = 'en'
    expect(t('rule.playlists.value', ruleValues(INFO, null))).toBe('since 19/07/2026')
  })

  it('do without a source that has no plays and without the coverage', () => {
    const values = ruleValues(INFO, null)
    expect(values).toMatchObject({ importPlays: '0 Streams', importFirst: '–', coverage: '–' })
  })
})

it('spans are in seconds unless they are whole minutes', () => {
  expect([span(30_000), span(60_000), span(90_000), span(3_600_000)]).toEqual([
    ...['30 s', '1 min', '90 s', '60 min'],
  ])
})
