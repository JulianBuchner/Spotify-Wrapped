/** Counts and times of listening as text. */
import { t, tn } from '@/i18n'
import { formatNumber } from '@/i18n/format'
import type { Measure } from '@shared/types'

const MINUTE = 60_000
const HOUR = 3_600_000

export const streams = (count: number): string => tn('streams.count', Math.round(count))

/** Rounded, for sums: "10.941 h", "3,4 h", "45 min" */
export function hours(ms: number): string {
  if (ms < HOUR) return duration(ms)
  const value = ms / HOUR
  return t('time.hours', { count: formatNumber(value, value < 9.95 ? 1 : 0) })
}

/** To the minute: "2 h 20 min" */
export function duration(ms: number): string {
  const minutes = Math.floor(ms / MINUTE)
  if (ms > 0 && !minutes) return t('time.underMinute')
  const rest = t('time.minutes', { count: minutes % 60 })
  if (minutes < 60) return rest
  return `${t('time.hours', { count: formatNumber(Math.floor(minutes / 60)) })} ${rest}`
}

/** `value` is milliseconds for the playtime. */
export const amount = (value: number, measure: Measure): string =>
  measure === 'playtime' ? hours(value) : streams(value)

/* In a chart the playtime is in hours, so that its axis has round numbers. */

export const toChart = (value: number, measure: Measure): number =>
  measure === 'playtime' ? value / HOUR : value

export const chartAmount = (value: number, measure: Measure): string =>
  amount(measure === 'playtime' ? value * HOUR : value, measure)

export function chartAxis(value: number, measure: Measure): string {
  const count = formatNumber(value, Number.isInteger(value) ? 0 : 1)
  return measure === 'playtime' ? t('time.hours', { count }) : count
}

/** "vor 5 min", "vor 3 Tagen" */
export function ago(iso: string, now = Date.now()): string {
  const minutes = Math.floor((now - Date.parse(iso)) / MINUTE)
  if (minutes < 1) return t('time.now')
  if (minutes < 60) return t('time.minutesAgo', { count: minutes })
  if (minutes < 24 * 60) return t('time.hoursAgo', { count: Math.floor(minutes / 60) })
  return tn('time.daysAgo', Math.floor(minutes / (24 * 60)))
}
