import { describe, expect, it } from 'vitest'
import { applyFacets, type FacetGroup } from './facets'

interface Item {
  name: string
  kind: string
  tags: string[]
}

const ITEMS: Item[] = [
  { name: 'a', kind: 'x', tags: ['1', '2'] },
  { name: 'b', kind: 'x', tags: ['2'] },
  { name: 'c', kind: 'y', tags: ['1'] },
  { name: 'd', kind: 'z', tags: [] },
]

const GROUPS: FacetGroup<Item>[] = [
  {
    key: 'kind',
    label: () => 'Kind',
    values: (i) => [i.kind],
    optionLabel: (v) => v,
    order: ['z', 'y', 'x'],
  },
  { key: 'tag', label: () => 'Tag', values: (i) => i.tags, optionLabel: (v) => `#${v}` },
]

const run = (selection: Record<string, string[]>) => {
  const { items, facets } = applyFacets(ITEMS, GROUPS, selection)
  return {
    names: items.map((i) => i.name).join(''),
    counts: facets.map((f) => f.options.map((o) => `${o.label}:${o.count}`).join(' ')),
  }
}

describe('applyFacets', () => {
  it('shows everything without a selection', () => {
    expect(run({})).toEqual({ names: 'abcd', counts: ['z:1 y:1 x:2', '#1:2 #2:2'] })
  })

  it('widens within a group and narrows between groups', () => {
    expect(run({ kind: ['x', 'y'] }).names).toBe('abc')
    expect(run({ kind: ['x', 'y'], tag: ['1'] }).names).toBe('ac')
  })

  it('counts with the other groups only and hides options without hits', () => {
    expect(run({ kind: ['y'] }).counts).toEqual(['z:1 y:1 x:2', '#1:1'])
  })

  it('keeps a selected option without hits, so it can be removed', () => {
    expect(run({ kind: ['z'], tag: ['1'] })).toEqual({
      names: '',
      counts: ['z:0 y:1 x:1', '#1:0'],
    })
  })
})
