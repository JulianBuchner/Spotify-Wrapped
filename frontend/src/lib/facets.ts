/** Filter groups of a collection as pure functions: which items stay, and the count per option. */

export interface FacetGroup<T> {
  /** Also the name of the query parameter. */
  key: string
  label: () => string
  /** The values of one item, e.g. its genre. */
  values: (item: T) => readonly string[]
  optionLabel: (value: string) => string
  /** Fixed order of the options; default: most hits first. */
  order?: readonly string[]
  /** Filled dot in front of the option (data colour). */
  color?: (value: string) => string
}

export type Selection = Record<string, readonly string[]>

export interface FacetOption {
  value: string
  label: string
  count: number
  selected: boolean
  color?: string
}

export interface Facet {
  key: string
  label: string
  options: FacetOption[]
}

/**
 * Several options of one group widen the result, several groups narrow it. The count of an option
 * says how many items it would show with the other groups as they are.
 */
export function applyFacets<T>(
  items: readonly T[],
  groups: readonly FacetGroup<T>[],
  selection: Selection,
): { items: T[]; facets: Facet[] } {
  const matches = (item: T, group: FacetGroup<T>) => {
    const wanted = selection[group.key] ?? []
    return !wanted.length || group.values(item).some((value) => wanted.includes(value))
  }

  const facets = groups.map((group) => {
    const others = groups.filter((g) => g !== group)
    const selected = selection[group.key] ?? []
    const counts = new Map<string, number>(selected.map((value) => [value, 0]))
    for (const item of items) {
      const counted = others.every((other) => matches(item, other))
      for (const value of group.values(item)) {
        counts.set(value, (counts.get(value) ?? 0) + (counted ? 1 : 0))
      }
    }
    const options = [...counts]
      .filter(([value, count]) => count > 0 || selected.includes(value))
      .map(([value, count]) => ({
        value,
        count,
        label: group.optionLabel(value),
        selected: selected.includes(value),
        color: group.color?.(value),
      }))
    const { order } = group
    options.sort((a, b) =>
      order
        ? order.indexOf(a.value) - order.indexOf(b.value)
        : b.count - a.count || a.label.localeCompare(b.label),
    )
    return { key: group.key, label: group.label(), options }
  })

  return {
    items: items.filter((item) => groups.every((group) => matches(item, group))),
    facets: facets.filter((facet) => facet.options.length > 0),
  }
}
