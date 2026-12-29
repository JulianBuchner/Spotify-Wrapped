/**
 * Evenly spaced labels for a time axis. ECharts starts again at every month, which gives 1, 3, 5,
 * 9 December. All in the time zone of the device.
 */
import type { TickUnit } from '@/i18n/format'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** Unit, count and length in milliseconds. Clock steps in hours, the others in days and months. */
const STEPS: [unit: TickUnit, count: number, length: number][] = [
  ...[1 / 12, 1 / 4, 1 / 2, 1, 2, 3, 6, 12].map((n): [TickUnit, number, number] => [
    'clock',
    n,
    n * HOUR,
  ]),
  ...[1, 2, 4, 7, 14].map((n): [TickUnit, number, number] => ['day', n, n * DAY]),
  ...[1, 2, 3, 6, 12, 24, 60, 120].map((n): [TickUnit, number, number] => [
    'month',
    n,
    n * 30.4 * DAY,
  ]),
]

/**
 * At most about `max` moments from `from` to `to`, and what their labels show. `least`: the shortest
 * time between two points, so that values per day never get hours below them.
 */
export function timeTicks(
  from: number,
  to: number,
  max: number,
  least = 0,
): { unit: TickUnit; ticks: number[] } {
  const fits = ([unit, , length]: (typeof STEPS)[number]) =>
    (to - from) / length <= max && (unit !== 'clock' || least < 20 * HOUR)
  const [unit, count] = STEPS.find(fits) ?? STEPS.at(-1)!
  const start = new Date(from)
  const [year, month, day] = [start.getFullYear(), start.getMonth(), start.getDate()]
  // Clock and months at round values, days counted from the first one.
  const at = (i: number): number => {
    if (unit === 'clock') return new Date(year, month, day, 0, i * count * 60).getTime()
    if (unit === 'day') return new Date(year, month, day + i * count).getTime()
    const firstMonth = year * 12 + month
    return new Date(0, firstMonth - (firstMonth % count) + i * count - 1900 * 12).getTime()
  }
  const ticks: number[] = []
  for (let i = 0; at(i) <= to; i++) if (at(i) >= from) ticks.push(at(i))
  return { unit, ticks }
}
