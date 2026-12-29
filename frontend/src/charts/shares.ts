/** Shares of a whole over time (AreaChart.vue). */

/** Each value with its neighbours, weighted by a bell curve of `sigma` steps. 0 = as it is. */
export function smoothed(values: readonly number[], sigma: number): number[] {
  if (!sigma) return [...values]
  const reach = Math.ceil(sigma * 1.5)
  return values.map((_, i) => {
    let [sum, weights] = [0, 0]
    for (let d = -reach; d <= reach; d++) {
      const value = values[i + d]
      if (value === undefined) continue
      const weight = Math.exp(-(d * d) / (2 * sigma * sigma))
      sum += value * weight
      weights += weight
    }
    return sum / weights
  })
}

/**
 * `[series][step]` as shares of each step, 0 to 1. A step without anything is a gap (null), also
 * after smoothing, so that nothing is drawn where nothing was.
 */
export function toShares(rows: readonly (readonly number[])[], sigma = 0): (number | null)[][] {
  const steps = rows[0]?.length ?? 0
  const smooth = rows.map((row) => smoothed(row, sigma))
  const sum = (from: readonly (readonly number[])[], i: number) =>
    from.reduce((all, row) => all + row[i]!, 0)
  const isGap = Array.from({ length: steps }, (_, i) => sum(rows, i) <= 0)
  return smooth.map((row) => row.map((value, i) => (isGap[i] ? null : value / sum(smooth, i))))
}

/** Where a name fits into its area. `at` = step, `share` = middle between 0 and 1. */
export interface Spot {
  at: number
  share: number
  /** Free height there, 0 to 1. */
  room: number
}

/**
 * The place with the most room for a text that is `length` steps long, for each area of the stack. No
 * text covers a step in `blocked`.
 */
export function widestSpots(
  shares: readonly (readonly (number | null)[])[],
  lengths: readonly number[],
  blocked: readonly number[] = [],
) {
  const steps = shares[0]?.length ?? 0
  const below = new Array<number>(steps).fill(0)
  return shares.map((row, r): Spot | null => {
    const lower = [...below]
    row.forEach((value, i) => (below[i]! += value ?? 0))
    const half = Math.ceil(lengths[r]! / 2)
    let best: Spot | null = null
    for (let at = half; at < steps - half; at++) {
      if (blocked.some((step) => Math.abs(step - at) <= half)) continue
      let [from, to] = [0, 1]
      for (let i = at - half; i <= at + half; i++) {
        if (row[i] === null) to = -1
        from = Math.max(from, lower[i]!)
        to = Math.min(to, below[i]!)
      }
      if (to - from > (best?.room ?? 0)) best = { at, share: (from + to) / 2, room: to - from }
    }
    return best
  })
}
