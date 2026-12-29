/** The steps of a time axis as the API names them. */
import { formatDate, formatMonth } from '@/i18n/format'
import { t } from '@/i18n'
import { addDays, dayTime, toDay, weekday } from './days'

export type Granularity = 'day' | 'week' | 'month'

/** First day of a step. Weeks are those of SQLite's %W: number 1 starts with the first Monday. */
export function bucketDay(bucket: string, granularity: Granularity): string {
  if (granularity === 'day') return bucket
  if (granularity === 'month') return `${bucket}-01`
  const [year, week] = bucket.split('-') as [string, string]
  const newYear = `${year}-01-01`
  if (Number(week) === 0) return newYear
  const firstMonday = addDays(newYear, (7 - weekday(newYear)) % 7)
  return addDays(firstMonday, (Number(week) - 1) * 7)
}

export const bucketTime = (bucket: string, granularity: Granularity): number =>
  dayTime(bucketDay(bucket, granularity))

/** Full name of a step: "08.12.2026", "Woche ab 07.12.2026" or "Dezember 2026". */
export function bucketName(time: number, granularity: Granularity): string {
  const day = toDay(new Date(time))
  if (granularity === 'month') return formatMonth(day.slice(0, 7), true)
  return granularity === 'day' ? formatDate(day) : t('time.weekFrom', { date: formatDate(day) })
}
