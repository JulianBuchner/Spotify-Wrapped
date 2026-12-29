import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, dayTime, daysUntil, toDay, weekday } from './days'

describe('days', () => {
  it('counts over the end of a year and a change of the clock', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysUntil('2026-03-30', 3)).toEqual(['2026-03-28', '2026-03-29', '2026-03-30'])
    expect(daysUntil('2026-10-26', 3)).toEqual(['2026-10-24', '2026-10-25', '2026-10-26'])
    expect(toDay(new Date(dayTime('2026-10-25')))).toBe('2026-10-25')
    expect(daysBetween('2026-10-20', '2026-10-30')).toBe(10)
  })

  it('starts the week on Monday', () => {
    expect(weekday('2026-12-28')).toBe(0)
    expect(weekday('2026-12-27')).toBe(6)
  })
})
