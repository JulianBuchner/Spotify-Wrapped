import { describe, expect, it } from 'vitest'
import { customRange, granularityOf } from './usePlayFilter'

describe('own period', () => {
  it('has the whole last day in it, in the time zone of the device', () => {
    // Vienna is one hour ahead in winter and two in summer.
    expect(customRange('2026-11-23', '2026-12-08')).toEqual({
      from: '2026-11-22T23:00:00.000Z',
      to: '2026-12-08T22:59:59.999Z',
    })
    expect(customRange('2026-07-01', '').from).toBe('2026-06-30T22:00:00.000Z')
    expect(customRange('2026-07-01', '').to).toBeUndefined()
  })
})

describe('steps of the time axis', () => {
  it('follow the length of the period', () => {
    expect(granularityOf('thisWeek')).toBe('day')
    expect(granularityOf('months12')).toBe('week')
    expect(granularityOf('all')).toBe('month')
    expect(granularityOf('custom', '2026-12-01', '2026-12-31')).toBe('day')
    expect(granularityOf('custom', '2026-05-01', '2026-01-01')).toBe('week')
    expect(granularityOf('custom', '2026-05-01')).toBe('month')
  })
})
