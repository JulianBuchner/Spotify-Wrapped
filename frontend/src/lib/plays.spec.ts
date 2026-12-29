import { describe, expect, it } from 'vitest'
import { ago, chartAmount, chartAxis, duration, hours, streams, toChart } from './plays'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

describe('times of listening', () => {
  it('are rounded for sums', () => {
    expect(hours(10_941.4 * HOUR)).toBe('10.941 h')
    expect(hours(3.44 * HOUR)).toBe('3,4 h')
    // No "10,0 h" next to "10 h".
    expect(hours(9.97 * HOUR)).toBe('10 h')
    expect(hours(45.9 * MINUTE)).toBe('45 min')
  })

  it('are exact to the minute', () => {
    expect(duration(140 * MINUTE)).toBe('2 h 20 min')
    expect(duration(20_000)).toBe('unter 1 min')
    expect(duration(0)).toBe('0 min')
  })

  it('are hours in a chart', () => {
    expect(toChart(90 * MINUTE, 'playtime')).toBe(1.5)
    expect(chartAmount(1.5, 'playtime')).toBe('1,5 h')
    expect(chartAxis(200, 'playtime')).toBe('200 h')
    expect(chartAxis(0.5, 'playtime')).toBe('0,5 h')
    expect(chartAxis(2000, 'streams')).toBe('2.000')
    expect(toChart(7, 'streams')).toBe(7)
  })
})

describe('streams', () => {
  it('have one word for one and for many', () => {
    expect(streams(1)).toBe('1 Stream')
    expect(streams(212_524)).toBe('212.524 Streams')
  })
})

describe('time since a play', () => {
  it('gets coarser', () => {
    const now = Date.parse('2026-12-29T12:00:00Z')
    expect(ago('2026-12-29T11:59:40Z', now)).toBe('gerade eben')
    expect(ago('2026-12-29T11:20:00Z', now)).toBe('vor 40 min')
    expect(ago('2026-12-29T07:00:00Z', now)).toBe('vor 5 h')
    expect(ago('2026-12-28T10:00:00Z', now)).toBe('vor 1 Tag')
    expect(ago('2026-12-08T12:00:00Z', now)).toBe('vor 21 Tagen')
  })
})
