<script setup lang="ts">
/** One group of the filters: folds, every option with its count, long groups end with "Alle …". */
import { computed, ref } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'
import { formatNumber } from '@/i18n/format'
import type { Facet } from '@/lib/facets'

const props = defineProps<{ facet: Facet }>()
const emit = defineEmits<{ toggle: [value: string] }>()

const SHORT = 8

const open = ref(true)
const all = ref(false)
const selected = computed(() => props.facet.options.filter((o) => o.selected).length)
const visible = computed(() => {
  const { options } = props.facet
  // "Alle anzeigen" for one or two more would not save any room.
  if (all.value || options.length <= SHORT + 2) return options
  return options.filter((o, i) => i < SHORT || o.selected)
})
</script>

<template>
  <section class="group">
    <h3>
      <button type="button" class="group-head" :aria-expanded="open" @click="open = !open">
        <span>{{ facet.label }}</span>
        <span v-if="selected" class="group-count tabular">{{ selected }}</span>
        <AppIcon class="arrow" name="chevron-down" :size="18" />
      </button>
    </h3>
    <div v-if="open" class="group-body">
      <label v-for="o in visible" :key="o.value" class="option">
        <input type="checkbox" :checked="o.selected" @change="emit('toggle', o.value)" />
        <span v-if="o.color" class="dot" :style="{ background: o.color }"></span>
        <span class="option-label">{{ o.label }}</span>
        <span class="option-count tabular">{{ formatNumber(o.count) }}</span>
      </label>
      <button
        v-if="visible.length < facet.options.length"
        type="button"
        class="more"
        @click="all = true"
      >
        {{ t('filter.showAll', { count: facet.options.length }) }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.group + .group {
  border-top: 1px solid var(--divider);
}

.group-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  min-height: 48px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--text);
  font-weight: 600;
  font-size: var(--fs-md);
  text-align: left;
}

.group-count {
  min-width: 20px;
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  background: var(--accent);
  color: var(--on-accent);
  font-size: var(--fs-xs);
  text-align: center;
}

.arrow {
  margin-left: auto;
  color: var(--muted);
  transition: transform 0.15s var(--ease);
}

.group-head[aria-expanded='true'] .arrow {
  transform: rotate(180deg);
}

.group-body {
  display: flex;
  flex-direction: column;
  padding-bottom: var(--space-3);
}

.option {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 34px;
  font-size: var(--fs-md);
  cursor: pointer;
}

.option input {
  flex: none;
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--accent);
}

.dot {
  flex: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--dot-ring);
}

.option-label {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.option-count {
  color: var(--muted);
  font-size: var(--fs-sm);
}

.more {
  align-self: flex-start;
  min-height: 34px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--accent-ink);
  font-size: var(--fs-sm);
  font-weight: 600;
}

@media (pointer: coarse) {
  .option,
  .more {
    min-height: var(--touch);
  }
}
</style>
