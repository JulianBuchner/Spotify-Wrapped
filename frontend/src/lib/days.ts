/** Calendar days as `YYYY-MM-DD` in the time zone of the device. */

/** Noon, so that no change of the clock moves a day. */
const noon = (day: string) => new Date(`${day}T12:00`)
const two = (n: number) => String(n).padStart(2, '0')

export const toDay = (date: Date): string =>
  `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`

export function addDays(day: string, count: number): string {
  const date = noon(day)
  date.setDate(date.getDate() + count)
  return toDay(date)
}

/** The start of the day in milliseconds, for a time axis. */
export const dayTime = (day: string): number => new Date(`${day}T00:00`).getTime()

/** 0 = Monday */
export const weekday = (day: string): number => (noon(day).getDay() + 6) % 7

/** Days from `from` to `to`, 0 for the same day. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((noon(to).getTime() - noon(from).getTime()) / 86_400_000)

/** `count` days up to and including `last`, oldest first. */
export const daysUntil = (last: string, count: number): string[] =>
  Array.from({ length: count }, (_, i) => addDays(last, i - count + 1))
