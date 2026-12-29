/** Names and colours of the genre groups (backend/src/data/genreGroups.ts). */
import { REST } from '@/charts/series'
import type { AreaSeries } from '@/components/charts/AreaChart.vue'
import { t, type MessageKey } from '@/i18n'
import { de } from '@/i18n/de'
import type { GenreLevel, GenreOverTime } from '@shared/types'

/**
 * The colour of each group, from the most to the least listened one. The order is fixed, so a group
 * keeps its colour in every period. The groups that are missing here have about 0.4 % of the
 * listening time together and go into "Andere".
 */
const ORDER: Record<GenreLevel, readonly string[]> = {
  group: [
    ...['edm', 'hardstyle', 'bass', 'trance', 'bounce', 'germanrap', 'pop', 'hiphop'],
    ...['hypertechno', 'techno', 'schlager', 'rock', 'germanpop', 'eurodance', 'latin'],
  ],
  broad: ['dance', 'hard', 'bass', 'hiphop', 'pop', 'techno', 'rock', 'other'],
}

/** `label` is the name from the API, for a group this version does not know yet. */
export function genreName(key: string, level: GenreLevel, label = key): string {
  const id = level === 'broad' ? `broad.${key}` : `group.${key}`
  return id in de ? t(id as MessageKey) : label
}

/** The groups in the order of their colours, all others as one. */
export function genreAreas({ rows, values }: GenreOverTime, level: GenreLevel): AreaSeries[] {
  const known = ORDER[level].flatMap((key, i) => {
    const row = rows.findIndex((r) => r.key === key)
    if (row < 0) return []
    return [{ name: genreName(key, level, rows[row]!.label), values: values[row]!, slot: i + 1 }]
  })
  const others = values.filter((_, row) => !ORDER[level].includes(rows[row]!.key))
  if (!others.length) return known
  const sum = others[0]!.map((_, i) => others.reduce((all, row) => all + row[i]!, 0))
  return [...known, { name: t('charts.others'), values: sum, slot: REST }]
}
