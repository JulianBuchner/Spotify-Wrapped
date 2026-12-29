import { describe, expect, it } from 'vitest'
import { inRange, periodRange } from './period'

const TODAY = '2026-12-28'

describe('periodRange', () => {
  it('counts today as one of the days', () => {
    expect(periodRange('days30', TODAY)).toEqual({ from: '2026-11-29', to: TODAY })
    expect(periodRange('months12', TODAY)).toEqual({ from: '2025-12-29', to: TODAY })
    expect(periodRange('months12', '2028-02-29').from).toBe('2027-03-02')
  })

  it('knows days and weeks from Monday to Sunday', () => {
    expect(periodRange('today', TODAY)).toEqual({ from: TODAY, to: TODAY })
    expect(periodRange('days7', TODAY).from).toBe('2026-12-22')
    // 28 December 2026 is a Monday.
    expect(periodRange('thisWeek', TODAY)).toEqual({ from: TODAY, to: TODAY })
    expect(periodRange('lastWeek', TODAY)).toEqual({ from: '2026-12-21', to: '2026-12-27' })
    expect(periodRange('thisWeek', '2027-01-03').from).toBe(TODAY)
  })

  it('knows calendar years', () => {
    expect(periodRange('thisYear', TODAY).from).toBe('2026-01-01')
    expect(periodRange('lastYear', TODAY)).toEqual({ from: '2025-01-01', to: '2025-12-31' })
  })

  it('takes own days in any order and open ends', () => {
    const range = { from: '2026-03-01', to: '2026-05-01' }
    expect(periodRange('custom', TODAY, '2026-05-01', '2026-03-01')).toEqual(range)
    expect(inRange('2026-05-01', range)).toBe(true)
    expect(inRange('2026-05-02', range)).toBe(false)
    expect(inRange('1999-01-01', periodRange('custom', TODAY, '', '2026-03-01'))).toBe(true)
  })
})
