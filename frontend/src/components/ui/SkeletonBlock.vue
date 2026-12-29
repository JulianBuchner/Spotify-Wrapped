<script setup lang="ts">
/** Placeholder while loading, in the shape of what comes: rows, tiles, boxes or a chart in a box. */
import { t } from '@/i18n'

withDefaults(defineProps<{ kind?: 'rows' | 'tiles' | 'boxes' | 'chart'; count?: number }>(), {
  kind: 'rows',
  count: 6,
})

const GRID = { rows: 'stack', tiles: 'tile-grid', boxes: 'box-grid', chart: 'chart' }
</script>

<template>
  <div :class="GRID[kind]" role="status" :aria-label="t('common.loading')">
    <div
      v-for="i in kind === 'chart' ? 1 : count"
      :key="i"
      class="skeleton"
      :class="`is-${kind}`"
    ></div>
  </div>
</template>

<style scoped>
.is-rows {
  height: var(--touch);
  border-radius: var(--radius-sm);
}

.is-tiles {
  aspect-ratio: 3 / 4;
  border-radius: var(--radius-lg);
}

.chart {
  flex: 1;
  display: flex;
}

.is-chart {
  flex: 1;
  min-height: 220px;
  border-radius: var(--radius-sm);
}

.is-boxes {
  height: 180px;
  border-radius: var(--radius-lg);
}
</style>
