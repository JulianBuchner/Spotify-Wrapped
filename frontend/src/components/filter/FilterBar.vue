<script setup lang="ts">
/**
 * Row of the few filters that hold for a whole page, below its title: a search field, the period
 * (PeriodFilter.vue) and `.select` fields. For a collection with many options and their counts there
 * is FilterView.vue.
 *
 *   <FilterBar :changed="filter.changed.value" @reset="filter.reset()">
 *     <PeriodFilter …/>
 *     <select v-model="filter.values.genre" class="select" :aria-label="…">…</select>
 *   </FilterBar>
 */
import { t } from '@/i18n'

defineProps<{
  /** Something is set, so there is something to reset. */
  changed: boolean
}>()
const emit = defineEmits<{ reset: [] }>()
</script>

<template>
  <div class="filter-bar" role="group" :aria-label="t('filter.title')">
    <slot />
    <button v-if="changed" type="button" class="btn btn-ghost reset" @click="emit('reset')">
      {{ t('filter.resetShort') }}
    </button>
  </div>
</template>

<style scoped>
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.filter-bar :slotted(.search-field) {
  flex: 1 1 100%;
}

.filter-bar :slotted(.select) {
  flex: 1 1 140px;
  width: auto;
  min-width: 0;
}

.reset {
  color: var(--muted);
}

@media (min-width: 640px) {
  .filter-bar :slotted(.search-field) {
    flex: 1 1 240px;
    max-width: 360px;
  }

  .filter-bar :slotted(.select) {
    flex: 0 0 auto;
    min-width: 180px;
  }
}

/* With the mouse everything in the row is as high as a chip and has its text size. */
@media (min-width: 1024px) {
  .filter-bar {
    --touch: var(--chip-h);
    --fs-input: 14px;
  }

  .reset {
    min-height: var(--chip-h);
  }
}
</style>
