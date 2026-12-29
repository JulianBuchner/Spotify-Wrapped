import { describe, expect, it } from 'vitest'
import { timeTicks } from './timeTicks'

const at = (text: string) => new Date(text).getTime()
const between = (from: string, to: string, max: number) => {
  const { unit, ticks } = timeTicks(at(from), at(to), max)
  return [unit, ...ticks.map((tick) => new Date(tick).toLocaleString('sv').slice(0, 16))]
}

describe('timeTicks', () => {
  it('goes on evenly over the end of a month and a change of the clock', () => {
    expect(between('2026-10-21T00:00', '2026-11-05T00:00', 5)).toEqual([
      ...['day', '2026-10-21 00:00', '2026-10-25 00:00', '2026-10-29 00:00', '2026-11-02 00:00'],
    ])
  })

  it('has no hours for values per day', () => {
    const [from, to] = [at('2026-12-20T00:00'), at('2026-12-22T00:00')]
    expect(timeTicks(from, to, 8).unit).toBe('clock')
    expect(timeTicks(from, to, 8, 86_400_000)).toEqual({
      unit: 'day',
      ticks: [from, at('2026-12-21T00:00'), to],
    })
  })

  it('uses round hours and the first of a month', () => {
    expect(between('2026-12-28T10:20', '2026-12-28T20:00', 4)).toEqual([
      ...['clock', '2026-12-28 12:00', '2026-12-28 15:00', '2026-12-28 18:00'],
    ])
    expect(between('2026-01-06T00:00', '2026-12-28T00:00', 4)).toEqual([
      ...['month', '2026-04-01 00:00', '2026-07-01 00:00', '2026-10-01 00:00'],
    ])
    expect(between('2019-05-01T00:00', '2026-12-28T00:00', 4)).toEqual([
      ...['month', '2020-01-01 00:00', '2022-01-01 00:00', '2024-01-01 00:00', '2026-01-01 00:00'],
    ])
  })
})
