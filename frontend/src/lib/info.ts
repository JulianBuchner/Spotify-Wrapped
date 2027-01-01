/**
 * The rules on the page "So funktioniert's": which ones there are, in which box, and the values for the
 * gaps in their texts (`rule.<id>.name`, `.value` and `.text`). The numbers come from the backend, so a
 * changed constant shows here by itself. A rule that changes as such needs a new text.
 */
import { KEEP_MS, KEEP_POINTS_MS, REFRESH_MS } from '@/api/plays'
import { WARN_DAYS } from '@/composables/useSpotifyLogin'
import { t, type MessageKey } from '@/i18n'
import { formatDate, formatPercent } from '@/i18n/format'
import { toDay } from '@/lib/days'
import { streams } from '@/lib/plays'
import type { AppInfo } from '@shared/types'

export type RuleId = MessageKey extends infer K
  ? K extends `rule.${infer Id}.name`
    ? Id
    : never
  : never

export const TOPICS = [
  { title: 'info.counting', rules: ['poll', 'stream', 'pause', 'loop', 'seek', 'podcast'] },
  { title: 'info.playtime', rules: ['position', 'end', 'next', 'exact'] },
  { title: 'info.missing', rules: ['outage', 'offline', 'short', 'login'] },
  { title: 'info.sources', rules: ['import', 'api', 'recent', 'playlists'] },
  {
    title: 'info.terms',
    rules: [
      ...(['skipped', 'session', 'streak', 'earworm'] as const),
      ...(['forgotten', 'wearOut', 'newArtist', 'era'] as const),
    ],
  },
  { title: 'info.same', rules: ['artist', 'search', 'track', 'album', 'playlist'] },
  { title: 'info.genres', rules: ['origin', 'groups', 'overrides', 'coverage', 'newTracks'] },
  {
    title: 'info.time',
    rules: ['zone', 'week', 'rolling', 'live', 'views', 'large', 'usual'],
  },
] as const satisfies readonly { title: MessageKey; rules: readonly RuleId[] }[]

const MINUTE = 60_000
const NONE = '–'

/** "15 s", "5 min" */
export const span = (ms: number): string =>
  ms % MINUTE
    ? t('time.seconds', { count: Math.round(ms / 1000) })
    : t('time.minutes', { count: ms / MINUTE })

/** Whole minutes that are always enough. */
const upTo = (ms: number): string => span(Math.ceil(ms / MINUTE) * MINUTE)

const day = (iso: string | null | undefined): string =>
  iso ? formatDate(toDay(new Date(iso))) : NONE

/** `coverage`: share of the listening time with a genre, null while it loads. */
export function ruleValues(
  { rules, sources, playlistsSince }: AppInfo,
  coverage: number | null,
): Record<string, string | number> {
  return {
    poll: span(rules.pollMs),
    restart: span(rules.restartAfterMs),
    slack: span(rules.fullPlaySlackMs),
    gap: span(rules.gapAfterMs),
    recent: rules.recentLimit,
    loginDays: rules.loginDays,
    warnDays: WARN_DAYS,
    importPlays: streams(sources.import?.plays ?? 0),
    importFirst: day(sources.import?.first),
    importLast: day(sources.import?.last),
    apiPlays: streams(sources.api?.plays ?? 0),
    apiFirst: day(sources.api?.first),
    startTimesSince: formatDate(rules.startTimesSince),
    recentPlays: streams(sources.recent?.plays ?? 0),
    playlistsSince: day(playlistsSince),
    skip: span(rules.skipMs),
    sessionGap: span(rules.sessionGapMs),
    earwormDays: rules.earwormDays,
    forgottenDays: rules.forgottenDays,
    wearOutPlays: rules.wearOutMinPlays,
    fullYear: formatPercent(rules.fullYearShare),
    groups: rules.genreGroups,
    broad: rules.broadGroups,
    overrides: rules.artistOverrides,
    coverage: coverage === null ? NONE : formatPercent(coverage),
    enrich: span(rules.enrichMs),
    // Found by the next request, shown by the next look of the page.
    live: upTo(rules.pollMs + REFRESH_MS),
    // Answers are kept in the backend and in the browser.
    fresh: upTo(rules.cacheMs + KEEP_MS),
    freshLong: span(rules.longCacheMs),
    freshPoints: upTo(rules.pointsCacheMs + KEEP_POINTS_MS),
  }
}
