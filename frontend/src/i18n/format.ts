/** Numbers, dates and sorting in the language of the person. */
import { INTL_LOCALE, locale } from '.'

const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat | Intl.Collator>()

/** Intl objects are slow to create, so there is one per language and kind. */
function cached<T extends Intl.NumberFormat | Intl.DateTimeFormat | Intl.Collator>(
  kind: string,
  create: (tag: string) => T,
): T {
  const tag = INTL_LOCALE[locale.value]
  const key = `${tag} ${kind}`
  if (!cache.has(key)) cache.set(key, create(tag))
  return cache.get(key) as T
}

/** 1234.5 → "1.234,5" / "1,234.5" */
export function formatNumber(value: number, digits = 0): string {
  const options = { minimumFractionDigits: digits, maximumFractionDigits: digits }
  return cached(`n${digits}`, (tag) => new Intl.NumberFormat(tag, options)).format(value)
}

/** 0.42 → "42 %" / "42%", with one digit "42,0 %" / "42.0%" */
export function formatPercent(share: number, digits = 0): string {
  const options = {
    style: 'percent' as const,
    ...{ minimumFractionDigits: digits, maximumFractionDigits: digits },
  }
  return cached(`p${digits}`, (tag) => new Intl.NumberFormat(tag, options)).format(share)
}

const utc = (day: string) => new Date(`${day}T00:00:00Z`)

/** "2026-12-03" → "03.12.2026" / "03/12/2026" */
export function formatDate(day: string): string {
  return cached(
    'd',
    (tag) =>
      new Intl.DateTimeFormat(tag, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'UTC',
      }),
  ).format(utc(day))
}

/** "2026-12" → "Dez" / "Dec", long: "Dezember 2026" / "December 2026" */
export function formatMonth(month: string, long = false): string {
  return cached(
    long ? 'M' : 'm',
    (tag) =>
      new Intl.DateTimeFormat(tag, {
        month: long ? 'long' : 'short',
        year: long ? 'numeric' : undefined,
        timeZone: 'UTC',
      }),
  ).format(utc(`${month}-01`))
}

const dateFormat = (kind: string, options: Intl.DateTimeFormatOptions) =>
  cached(kind, (tag) => new Intl.DateTimeFormat(tag, options))

/** "2026-12-26" → "Samstag, 26. Dezember 2026" / "Saturday 26 December 2026" */
export function formatDay(day: string): string {
  return dateFormat('D', { dateStyle: 'full', timeZone: 'UTC' }).format(utc(day))
}

/** Monday to Sunday: "Mo" / "Mon" */
export function weekdayNames(): string[] {
  // 5 January 1970 was a Monday.
  return Array.from({ length: 7 }, (_, i) =>
    dateFormat('w', { weekday: 'short', timeZone: 'UTC' }).format((4 + i) * DAY),
  )
}

/* Moments in milliseconds, in the time zone of the device. */

const DAY = 86_400_000

export type TickUnit = 'clock' | 'day' | 'month'

/** Label on a time axis: the clock and at midnight the day, or the month and in January the year. */
export function formatTick(time: number, unit: TickUnit): string {
  const date = new Date(time)
  if (unit === 'clock' && (date.getHours() || date.getMinutes())) {
    return dateFormat('t', { hour: '2-digit', minute: '2-digit' }).format(time)
  }
  if (unit !== 'month') return dateFormat('a', { day: 'numeric', month: 'short' }).format(time)
  if (date.getMonth() === 0) return dateFormat('y', { year: 'numeric' }).format(time)
  return dateFormat('b', { month: 'short' }).format(time)
}

/** Full name of a moment on a time axis of the length `span`: the date, on a short one with the clock. */
export function formatTime(time: number, span: number): string {
  if (span > 2 * DAY) return dateFormat('T', { dateStyle: 'medium' }).format(time)
  return dateFormat('u', { dateStyle: 'medium', timeStyle: 'short' }).format(time)
}

/** "20:05" */
export function formatClock(time: number | string): string {
  return dateFormat('t', { hour: '2-digit', minute: '2-digit' }).format(new Date(time))
}

/** Alphabetical order, numbers by value. */
export function compareText(a: string, b: string): number {
  return cached('c', (tag) => new Intl.Collator(tag, { numeric: true })).compare(a, b)
}
