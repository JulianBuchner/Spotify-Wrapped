import { describe, expect, it } from 'vitest'
import { smoothed, toShares, widestSpots } from './shares'

describe('shares', () => {
  it('add up to a whole, a step without anything is a gap', () => {
    expect(
      toShares([
        [1, 0, 3],
        [3, 0, 1],
      ]),
    ).toEqual([
      [0.25, null, 0.75],
      [0.75, null, 0.25],
    ])
  })

  it('add up to a whole and keep their gaps after smoothing', () => {
    const [a, b] = toShares(
      [
        [1, 0, 3, 8],
        [3, 0, 1, 2],
      ],
      2,
    )
    expect(a![1]).toBeNull()
    for (const i of [0, 2, 3]) expect(a![i]! + b![i]!).toBeCloseTo(1)
  })

  it('stay the same where nothing changes', () => {
    for (const value of smoothed([4, 4, 4, 4], 2)) expect(value).toBeCloseTo(4)
  })

  it('find the place for a name inside of its area', () => {
    const shares = [
      [0.1, 0.1, 0.6, 0.6, 0.6, 0.1],
      [0.9, 0.9, 0.4, 0.4, 0.4, 0.9],
    ]
    expect(widestSpots(shares, [2, 2])[0]).toMatchObject({ at: 3, share: 0.3, room: 0.6 })
    expect(widestSpots(shares, [2, 2], [4])[0]).toMatchObject({ at: 1, room: 0.1 })
    // Longer than the drawing.
    expect(widestSpots(shares, [9, 2])[0]).toBeNull()
  })
})
