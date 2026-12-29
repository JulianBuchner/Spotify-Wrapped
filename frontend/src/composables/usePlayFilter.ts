/**
 * The filters every page has: a period and a playlist, kept in the address. A page adds its own
 * (`{ measure: 'playtime' }`) and says which period it starts with.
 */
import { computed } from 'vue'
import type { Params } from '@/api/plays'
import type { Granularity } from '@/lib/buckets'
import { dayTime, daysBetween, toDay } from '@/lib/days'
import { isPeriod, periodRange, type Period } from '@/lib/period'
import { useQueryFilter } from './useQueryFilter'

export const PERIODS = [
  ...(['today', 'thisWeek', 'lastWeek', 'days7', 'days30'] as const),
  ...(['thisYear', 'months12', 'all', 'custom'] as const),
]

/** Names of the API. It keeps the answers for "all_time" ready, so the name matters, not the days. */
const RANGE: Partial<Record<Period, string>> = {
  ...{ today: 'today', thisWeek: 'this_week', lastWeek: 'previous_week', days7: 'last_week' },
  ...{ days30: 'last_30_days', thisYear: 'ytd', months12: 'last_year', all: 'all_time' },
}

/** An own period as moments: both days count as a whole, in the time zone of the device. */
export function customRange(from: string, to: string): Params {
  const days = periodRange('custom', toDay(new Date()), from, to)
  return {
    from: days.from ? new Date(dayTime(days.from)).toISOString() : undefined,
    to: days.to ? new Date(`${days.to}T23:59:59.999`).toISOString() : undefined,
  }
}

/** Steps of a time axis: days up to a month, weeks up to a year, else months. */
export function granularityOf(period: Period, from = '', to = ''): Granularity {
  if (period === 'thisYear' || period === 'months12') return 'week'
  if (period === 'all') return 'month'
  if (period !== 'custom') return 'day'
  if (!from || !to) return 'month'
  const days = Math.abs(daysBetween(from, to))
  return days <= 31 ? 'day' : days <= 200 ? 'week' : 'month'
}

export function usePlayFilter<Extra extends string = never>(
  standard: Period,
  extra = {} as Record<Extra, string>,
) {
  const { values, changed, reset } = useQueryFilter({
    ...{ period: standard as string, from: '', to: '', playlist: '' },
    ...extra,
  } as Record<'period' | 'from' | 'to' | 'playlist' | Extra, string>)
  const all = values as Record<string, string>

  const period = computed({
    get: (): Period => (isPeriod(all.period!) ? all.period : standard),
    set: (next) => (all.period = next),
  })
  /** Only the period, for the list of playlists. */
  const range = computed((): Params =>
    period.value === 'custom'
      ? customRange(all.from!, all.to!)
      : { range: RANGE[period.value] ?? RANGE.all },
  )
  return {
    values,
    changed,
    reset,
    period,
    range,
    params: computed((): Params => ({ ...range.value, playlist: all.playlist })),
    granularity: computed(() => granularityOf(period.value, all.from, all.to)),
    /** Ended before today, so nothing can be added. */
    isOver: computed(
      () =>
        period.value === 'lastWeek' ||
        (period.value === 'custom' && !!all.to && all.to < toDay(new Date())),
    ),
  }
}

export type PlayFilter = ReturnType<typeof usePlayFilter>
