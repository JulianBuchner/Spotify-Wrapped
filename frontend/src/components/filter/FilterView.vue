<script setup lang="ts">
/**
 * Collection with search, filters and sorting: from 1100 px the filters are a column of 236 px that
 * scrolls on its own, below that a sheet behind the filter button.
 *
 *   <FilterView :filter="filter" :sorts="sorts" :search-label="…" :count-label="…">
 *     <div class="tile-grid">…</div>
 *   </FilterView>
 *
 * Slots: `default` (the results; "Keine Treffer" is shown by itself), `tools` (more buttons).
 */
import { ref } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import BaseSheet from '@/components/ui/BaseSheet.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import SearchField from '@/components/ui/SearchField.vue'
import type { FilterControls } from '@/composables/useFacetFilter'
import { useMediaQuery } from '@/composables/useMediaQuery'
import { t } from '@/i18n'
import FilterChips from './FilterChips.vue'
import FilterGroup from './FilterGroup.vue'

defineProps<{
  filter: FilterControls
  /** Number of results. */
  count: number
  /** "12 Bücher", on the button that closes the sheet. */
  countLabel: string
  searchLabel: string
  sorts: { value: string; label: string }[]
}>()

const wide = useMediaQuery('(min-width: 1100px)')
const sheetOpen = ref(false)
</script>

<template>
  <div class="filter-view">
    <div class="toolbar">
      <SearchField
        class="search"
        :model-value="filter.text.value"
        :label="searchLabel"
        @update:model-value="filter.setText"
      />
      <button
        v-if="!wide"
        type="button"
        class="btn filter-button"
        aria-haspopup="dialog"
        @click="sheetOpen = true"
      >
        <AppIcon name="filter" />
        {{ t('filter.title') }}
        <span v-if="filter.activeCount.value" class="badge badge-accent">
          {{ filter.activeCount.value }}
        </span>
      </button>
      <select
        class="select sort"
        :aria-label="t('filter.sort')"
        :value="filter.sort.value"
        @change="filter.setSort(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="s in sorts" :key="s.value" :value="s.value">{{ s.label }}</option>
      </select>
      <slot name="tools" />
    </div>

    <div class="layout" :class="{ 'has-column': wide }">
      <aside v-if="wide" class="column" :aria-label="t('filter.title')">
        <FilterGroup
          v-for="facet in filter.facets.value"
          :key="facet.key"
          :facet="facet"
          @toggle="filter.toggle(facet.key, $event)"
        />
      </aside>
      <div class="results">
        <FilterChips :filter="filter" />
        <slot v-if="count" />
        <EmptyState v-else icon="search" :title="t('filter.noHits')" :text="t('filter.noHitsText')">
          <button type="button" class="btn btn-primary" @click="filter.reset()">
            {{ t('filter.reset') }}
          </button>
        </EmptyState>
      </div>
    </div>

    <BaseSheet :open="sheetOpen && !wide" :title="t('filter.title')" @close="sheetOpen = false">
      <div>
        <FilterGroup
          v-for="facet in filter.facets.value"
          :key="facet.key"
          :facet="facet"
          @toggle="filter.toggle(facet.key, $event)"
        />
      </div>
      <template #footer>
        <button
          type="button"
          class="btn"
          :disabled="!filter.filtered.value"
          @click="filter.reset()"
        >
          {{ t('filter.resetShort') }}
        </button>
        <button type="button" class="btn btn-primary" @click="sheetOpen = false">
          {{ t('filter.show', { count: countLabel }) }}
        </button>
      </template>
    </BaseSheet>
  </div>
</template>

<style scoped>
.filter-view,
.results {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.search {
  flex: 1 1 100%;
}

.filter-button {
  flex: 1 1 0;
}

.sort {
  flex: 1.5 1 0;
}

.layout.has-column {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  gap: var(--space-7);
  align-items: start;
}

/* The filters stay reachable in a long list. */
.column {
  position: sticky;
  top: var(--space-4);
  max-height: calc(100dvh - 2 * var(--space-4));
  padding-right: var(--space-2);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--border-strong) transparent;
}

@media (min-width: 640px) {
  .search {
    flex: 1 1 260px;
  }

  .filter-button {
    flex: none;
  }

  .sort {
    flex: 0 0 200px;
  }
}
</style>
