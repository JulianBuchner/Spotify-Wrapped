<script setup lang="ts">
/** Mark and name of the app; a link to its start page. */
import { APP } from '@shared/app'
import AppMark from '@/components/ui/AppMark.vue'

defineProps<{ to: string }>()
</script>

<template>
  <RouterLink class="app-name" :to="to">
    <AppMark />
    <span class="ellipsis">{{ APP.name }}</span>
  </RouterLink>
</template>

<style scoped>
.app-name {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: var(--touch);
  color: var(--text);
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--fs-lg);
  letter-spacing: -0.01em;
}

@media (hover: hover) {
  .app-name:hover {
    color: var(--text);
  }
}
</style>
