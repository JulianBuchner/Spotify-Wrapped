/** Lines and labels of the Listening Cloud: days from left to right, hours from top to bottom. */
import { INTL_LOCALE, locale } from '@/i18n'

const DAY_MS = 86_400_000

export type DateStep = 'year' | 'month' | 'week' | 'day'

/** Coarse for a long time, fine for a short one. */
export function dateStep(days: number): DateStep {
  if (days <= 14) return 'day'
  if (days <= 120) return 'week'
  return days < 1.5 * 365 ? 'month' : 'year'
}

/** Start of the step before `time` and of all that follow up to `to`. */
export function dateTicks(from: number, to: number): { step: DateStep; ticks: number[] } {
  const step = dateStep(Math.max(1, (to - from) / DAY_MS))
  const start = new Date(from)
  const [year, month, day] = [start.getFullYear(), start.getMonth(), start.getDate()]
  const monday = day - ((start.getDay() + 6) % 7)
  // The calendar does the counting, so no change of the clock moves a line.
  const at = (i: number): number => {
    if (step === 'year') return new Date(year + i, 0, 1).getTime()
    if (step === 'month') return new Date(year, month + i, 1).getTime()
    return new Date(year, month, step === 'week' ? monday + i * 7 : day + i).getTime()
  }
  const ticks: number[] = []
  for (let i = 0; at(i) <= to; i++) ticks.push(at(i))
  return { step, ticks }
}

export function dateLabel(time: number, step: DateStep): string {
  const options: Intl.DateTimeFormatOptions = {
    year: { year: 'numeric' as const },
    month: { month: 'short' as const, year: '2-digit' as const },
    week: { day: 'numeric' as const, month: 'short' as const },
    day: { day: 'numeric' as const, month: 'short' as const },
  }[step]
  return new Intl.DateTimeFormat(INTL_LOCALE[locale.value], options).format(time)
}

/** At least four lines: every six hours, down to every quarter of an hour. */
export function hourTicks(from: number, to: number): number[] {
  const step = [6, 3, 1, 0.5, 0.25].find((s) => (to - from) / s >= 4) ?? 0.25
  const ticks: number[] = []
  for (let i = Math.ceil(from / step); i * step <= to + 1e-9; i++) ticks.push(i * step)
  return ticks
}

export function hourLabel(hour: number): string {
  const minutes = Math.round((hour - Math.floor(hour)) * 60)
  return `${Math.floor(hour)}:${String(minutes).padStart(2, '0')}`
}
