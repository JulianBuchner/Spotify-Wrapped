/**
 * Colours of several series in one chart: `--series-1` to `-15` in their fixed order, and grey for
 * "Andere". Columns and lines use ten at most. The areas of AreaChart.vue may use all of them: an area
 * keeps its place between the same neighbours, and the one under the pointer stands out. The smallest
 * ones beyond that go into "Andere".
 */
import type { ChartTheme } from './theme'

export const MAX_SERIES = 10
export const MAX_AREAS = 15

/** Colour of "Andere" in `slot`. */
export const REST = 0

export interface SeriesColor {
  /**
   * 1 to 15, `REST` = grey. Without it the position counts. Set it when a filter can change which
   * series there are, so that each keeps its colour.
   */
  slot?: number
}

export function slotOf(series: SeriesColor, index: number): number {
  const slot = series.slot ?? index + 1
  return slot > MAX_AREAS ? REST : slot
}

export const seriesVar = (slot: number): string => `var(--series-${slot || 'rest'})`

export const seriesColor = (t: ChartTheme, slot: number): string =>
  slot ? t[`series${slot}` as 'series1'] : t.seriesRest

/**
 * The biggest `most` rows by their sum, all others added up as the last one. `null` = nothing is
 * left for it. The rows keep their order.
 */
export function withRest<T extends { values: number[] }>(
  rows: readonly T[],
  most = MAX_SERIES,
): { kept: T[]; rest: number[] | null } {
  if (rows.length <= most) return { kept: [...rows], rest: null }
  const sum = ({ values }: T) => values.reduce((all, value) => all + value, 0)
  const kept = new Set([...rows].sort((a, b) => sum(b) - sum(a)).slice(0, most))
  const others = rows.filter((row) => !kept.has(row))
  const rest = rows[0]!.values.map((_, i) => others.reduce((all, row) => all + row.values[i]!, 0))
  return { kept: rows.filter((row) => kept.has(row)), rest: rest.some(Boolean) ? rest : null }
}
