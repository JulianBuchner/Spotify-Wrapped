<script setup lang="ts">
/**
 * What every chart has around its drawing: the legend for several series and the numbers as a table
 * for screen readers. Only used by the charts next to this file.
 */
import { seriesVar } from '@/charts/series'

defineProps<{
  /** Name of the table. */
  title: string
  /** Several series with the number of their colour (charts/series.ts). */
  legend?: { name: string; slot: number }[]
  /** One row of the table: its name and the values, with several series one for each. */
  rows: { name: string; values: string[] }[]
}>()
</script>

<template>
  <figure class="chart">
    <ul v-if="legend" class="legend" role="list" aria-hidden="true">
      <li v-for="({ name, slot }, i) in legend" :key="i">
        <span class="key" :style="{ background: seriesVar(slot) }"></span>
        <span class="ellipsis">{{ name }}</span>
      </li>
    </ul>
    <slot />
    <!-- A table does not shrink to a pixel itself, so it is wrapped. -->
    <div class="visually-hidden">
      <table>
        <caption>
          {{
            title
          }}
        </caption>
        <thead v-if="legend">
          <tr>
            <td></td>
            <th v-for="({ name }, i) in legend" :key="i" scope="col">{{ name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, r) in rows" :key="r">
            <th scope="row">{{ row.name }}</th>
            <td v-for="(value, i) in row.values" :key="i">{{ value }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </figure>
</template>

<style scoped>
.chart {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: var(--space-3);
  min-width: 0;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px var(--space-4);
  color: var(--text-2);
  font-size: var(--fs-xs);
}

.legend li {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.key {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 3px;
}
</style>
