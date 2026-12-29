<script setup lang="ts">
/**
 * Empty state: one sentence and the next step.
 *
 *   <EmptyState icon="book" :title="t('books.empty')" :text="t('books.emptyText')">
 *     <RouterLink class="btn btn-primary" to="/buecher/neu">…</RouterLink>
 *   </EmptyState>
 */
import AppIcon from './AppIcon.vue'
import type { IconName } from './icons'

withDefaults(defineProps<{ title: string; text?: string; icon?: IconName }>(), {
  text: undefined,
  icon: 'info',
})
</script>

<template>
  <div class="empty-state">
    <div class="empty-icon" aria-hidden="true">
      <AppIcon :name="icon" :size="26" />
    </div>
    <strong>{{ title }}</strong>
    <p v-if="text" class="empty-text">{{ text }}</p>
    <div v-if="$slots.default" class="empty-actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty-state {
  text-align: center;
  padding: 36px var(--space-4);
  color: var(--muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.empty-icon {
  width: 56px;
  height: 56px;
  border-radius: var(--radius-lg);
  background: var(--accent-soft);
  color: var(--accent-ink);
  display: grid;
  place-items: center;
  margin-bottom: 6px;
}

strong {
  color: var(--text);
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--fs-lg);
}

.empty-text {
  max-width: 36ch;
}

.empty-actions {
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-2);
}
</style>
