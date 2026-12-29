/** Periods to choose from in a filter row. An app offers the ones that suit it (PeriodFilter.vue). */
import { addDays, weekday } from './days'

export const PERIODS = [
  'today',
  'thisWeek',
  'lastWeek',
  'days7',
  'days30',
  'days90',
  'months12',
  'thisYear',
  'lastYear',
  'all',
  'custom',
] as const
export type Period = (typeof PERIODS)[number]

export const isPeriod = (value: string): value is Period =>
  (PERIODS as readonly string[]).includes(value)

/** First and last day, both included; null = open. */
export interface DayRange {
  from: string | null
  to: string | null
}

/** Weeks start on Monday. `from` and `to` are the days of `custom`, '' = open; they may be the wrong way round. */
export function periodRange(period: Period, today: string, from = '', to = ''): DayRange {
  const year = Number(today.slice(0, 4))
  const monday = addDays(today, -weekday(today))
  switch (period) {
    case 'today':
      return { from: today, to: today }
    case 'thisWeek':
      return { from: monday, to: today }
    case 'lastWeek':
      return { from: addDays(monday, -7), to: addDays(monday, -1) }
    case 'days7':
      return { from: addDays(today, -6), to: today }
    case 'days30':
      return { from: addDays(today, -29), to: today }
    case 'days90':
      return { from: addDays(today, -89), to: today }
    case 'months12':
      return { from: addDays(`${year - 1}${today.slice(4)}`, 1), to: today }
    case 'thisYear':
      return { from: `${year}-01-01`, to: today }
    case 'lastYear':
      return { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` }
    case 'all':
      return { from: null, to: null }
    case 'custom':
      return from && to && from > to
        ? { from: to, to: from }
        : { from: from || null, to: to || null }
  }
}

export const inRange = (day: string, { from, to }: DayRange): boolean =>
  (!from || day >= from) && (!to || day <= to)
