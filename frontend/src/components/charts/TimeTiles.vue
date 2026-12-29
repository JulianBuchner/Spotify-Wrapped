<script setup lang="ts">
/**
 * One answer for each year or month: the most read author of every year. The coloured lines form a
 * band over time, equal colours are the same entry. They start a new line where there is no room.
 *
 *   <TimeTiles :title="…" :tiles="[{ time: '2026', name: '…', note: '29 Std.', slot: 1 }]" />
 */
import { seriesVar, type SeriesColor } from '@/charts/series'

export interface TimeTile extends SeriesColor {
  time: string
  name: string
  note?: string
}

defineProps<{
  /** Name of the list for screen readers. */
  title: string
  /** Oldest first. `slot` as in charts/series.ts, without it the line is grey. */
  tiles: TimeTile[]
}>()
</script>

<template>
  <ol class="tiles" role="list" :aria-label="title">
    <li v-for="(tile, i) in tiles" :key="i">
      <span class="line" :style="{ background: seriesVar(tile.slot ?? 0) }"></span>
      <span class="muted xsmall tabular">{{ tile.time }}</span>
      <strong :title="tile.name">{{ tile.name }}</strong>
      <span v-if="tile.note" class="muted xsmall tabular">{{ tile.note }}</span>
    </li>
  </ol>
</template>

<style scoped>
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(104px, 1fr));
  gap: var(--space-4) 2px;
}

li {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.line {
  height: 6px;
  margin-bottom: 6px;
}

strong {
  display: -webkit-box;
  overflow: hidden;
  /* Two lines, so that the notes stand side by side. */
  min-height: 2.5em;
  padding-right: var(--space-2);
  font-size: var(--fs-md);
  line-height: 1.25;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
</style>
