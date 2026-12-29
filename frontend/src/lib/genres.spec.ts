import { describe, expect, it } from 'vitest'
import { REST } from '@/charts/series'
import { genreAreas, genreName } from './genres'

const DATA = {
  buckets: ['2026-01', '2026-02'],
  rows: [
    { key: 'hardstyle', label: 'Hardstyle & hardcore', total: 9 },
    { key: 'indie', label: 'Indie & alternative', total: 3 },
    { key: 'edm', label: 'EDM & big room', total: 2 },
    { key: 'brandnew', label: 'Brand new', total: 1 },
  ],
  values: [
    [5, 4],
    [1, 2],
    [1, 1],
    [0, 1],
  ],
}

describe('genre groups', () => {
  it('have a fixed colour, whatever is on top in this period, and small ones are added up', () => {
    expect(genreAreas(DATA, 'group')).toEqual([
      { name: 'EDM & Big Room', values: [1, 1], slot: 1 },
      { name: 'Hardstyle & Hardcore', values: [5, 4], slot: 2 },
      { name: 'Andere', values: [1, 3], slot: REST },
    ])
  })

  it('use the name of the API for a group without a text', () => {
    expect(genreName('germanrap', 'group')).toBe('Deutschrap')
    expect(genreName('brandnew', 'group', 'Brand new')).toBe('Brand new')
  })
})
