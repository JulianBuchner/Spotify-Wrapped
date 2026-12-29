import { describe, expect, it } from 'vitest'
import { themeTokens } from '@/styles/testTokens'
import { MAX_AREAS, REST, seriesVar, slotOf, withRest } from './series'

describe('series', () => {
  it('have a colour for each slot in both themes', () => {
    const slots = Array.from({ length: MAX_AREAS }, (_, i) => i + 1)
    for (const tokens of Object.values(themeTokens)) {
      const colors = [...slots, REST].map((slot) => tokens[seriesVar(slot).slice(4, -1)])
      expect(new Set(colors).size).toBe(MAX_AREAS + 1)
      expect(colors).not.toContain(undefined)
    }
  })

  it('take the position as colour, a fixed one goes first, and grey after the last', () => {
    expect(slotOf({}, 0)).toBe(1)
    expect(slotOf({ slot: 4 }, 0)).toBe(4)
    expect(slotOf({}, MAX_AREAS)).toBe(REST)
  })

  it('add up the smallest, the others keep their order', () => {
    const rows = [
      { name: 'a', values: [1, 1] },
      { name: 'b', values: [5, 5] },
      { name: 'c', values: [0, 1] },
      { name: 'd', values: [9, 0] },
    ]
    const { kept, rest } = withRest(rows, 2)
    expect(kept.map(({ name }) => name)).toEqual(['b', 'd'])
    expect(rest).toEqual([1, 2])
    expect(withRest(rows, 4).rest).toBeNull()
  })
})
