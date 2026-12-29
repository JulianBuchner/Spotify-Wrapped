<script setup lang="ts">
/** Notice for the whole app (`ui.notice`), above the content of every page. Never for one action. */
import AppIcon from '@/components/ui/AppIcon.vue'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <div v-if="ui.notice" class="notice" :class="`is-${ui.notice.kind}`" role="status">
    <AppIcon name="alert" :size="20" />
    <p>{{ ui.notice.text() }}</p>
  </div>
</template>

<style scoped>
.notice {
  display: flex;
  gap: var(--space-3);
  /* Lines up with the page. */
  padding: var(--space-3) var(--gutter);
  font-size: var(--fs-md);
}

.notice :deep(.icon) {
  flex: none;
}

.is-warning {
  background: var(--warning-soft);
}

.is-warning :deep(.icon) {
  color: var(--warning-ink);
}

.is-danger {
  background: var(--danger-soft);
}

.is-danger :deep(.icon) {
  color: var(--danger-ink);
}
</style>
