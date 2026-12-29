import { describe, expect, it } from 'vitest'
import { dayTime } from './days'
import { bucketDay, bucketName } from './buckets'

describe('buckets', () => {
  it('start with their first day', () => {
    expect(bucketDay('2026-12-08', 'day')).toBe('2026-12-08')
    expect(bucketDay('2026-12', 'month')).toBe('2026-12-01')
  })

  it('count weeks like SQLite: week 1 has the first Monday, the days before are week 0', () => {
    // 5 January 2026 is a Monday, 1 January 2024 too.
    expect(bucketDay('2026-00', 'week')).toBe('2026-01-01')
    expect(bucketDay('2026-01', 'week')).toBe('2026-01-05')
    expect(bucketDay('2024-01', 'week')).toBe('2024-01-01')
    expect(bucketDay('2026-49', 'week')).toBe('2026-12-07')
  })

  it('have a full name', () => {
    expect(bucketName(dayTime('2026-12-07'), 'week')).toBe('Woche ab 07.12.2026')
    expect(bucketName(dayTime('2026-12-01'), 'month')).toBe('Dezember 2026')
  })
})
