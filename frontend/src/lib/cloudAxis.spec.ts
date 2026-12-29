import { describe, expect, it } from 'vitest'
import { dayTime, toDay } from './days'
import { dateTicks, hourLabel, hourTicks } from './cloudAxis'

const ticks = (from: string, to: string) => {
  const { step, ticks } = dateTicks(dayTime(from), dayTime(to))
  return [step, ...ticks.map((time) => toDay(new Date(time)))]
}

describe('dates of the cloud', () => {
  it('have steps that suit the time shown', () => {
    expect(ticks('2024-05-02', '2026-12-08')).toEqual([
      ...['year', '2024-01-01', '2025-01-01', '2026-01-01'],
    ])
    expect(ticks('2026-05-02', '2026-12-08').slice(0, 3)).toEqual([
      ...['month', '2026-05-01', '2026-06-01'],
    ])
    expect(ticks('2026-12-06', '2026-12-08')).toEqual([
      ...['day', '2026-12-06', '2026-12-07', '2026-12-08'],
    ])
  })

  it('start weeks on Monday, also over a change of the clock', () => {
    // 25 October 2026 has 25 hours.
    expect(ticks('2026-10-14', '2026-11-10')).toEqual([
      ...['week', '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09'],
    ])
  })
})

describe('hours of the cloud', () => {
  it('get finer when the day is stretched', () => {
    expect(hourTicks(0, 24)).toEqual([0, 6, 12, 18, 24])
    expect(hourTicks(17.9, 19).map(hourLabel)).toEqual([
      '18:00',
      '18:15',
      '18:30',
      '18:45',
      '19:00',
    ])
  })
})
