<script setup lang="ts">
/**
 * State with a fixed colour, an icon and a word. The colours never follow the accent.
 *
 *   <StatusBadge kind="success">{{ t('checklist.done') }}</StatusBadge>
 */
import AppIcon from './AppIcon.vue'
import type { IconName } from './icons'

withDefaults(
  defineProps<{ kind?: 'neutral' | 'success' | 'warning' | 'danger'; icon?: IconName }>(),
  { kind: 'neutral', icon: undefined },
)

const ICONS = {
  neutral: 'circle',
  success: 'circle-check',
  warning: 'circle-half',
  danger: 'alert',
} as const
</script>

<template>
  <span class="status" :class="`is-${kind}`">
    <AppIcon :name="icon ?? ICONS[kind]" :size="14" :stroke="2.4" />
    <slot />
  </span>
</template>

<style scoped>
.status {
  display: inline-flex;
  vertical-align: middle;
  align-items: center;
  gap: 6px;
  padding: 3px 10px 3px 8px;
  border-radius: var(--radius-pill);
  background: var(--surface-2);
  color: var(--text-2);
  font-size: var(--fs-xs);
  font-weight: 600;
  white-space: nowrap;
}

.is-success {
  background: var(--success-soft);
  color: var(--success-ink);
}

.is-warning {
  background: var(--warning-soft);
  color: var(--warning-ink);
}

.is-danger {
  background: var(--danger-soft);
  color: var(--danger-ink);
}
</style>
