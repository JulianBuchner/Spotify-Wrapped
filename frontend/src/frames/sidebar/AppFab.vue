<script setup lang="ts">
/** The main action as a round button at the bottom right (phones and tablets). */
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'
import { MAIN_ACTION } from '@/nav'
</script>

<template>
  <RouterLink
    v-if="MAIN_ACTION"
    class="fab"
    :to="MAIN_ACTION.to"
    :aria-label="t(MAIN_ACTION.label)"
  >
    <AppIcon :name="MAIN_ACTION.icon" :size="26" :stroke="2.4" />
  </RouterLink>
</template>

<style scoped>
.fab {
  position: fixed;
  right: calc(var(--space-4) + env(safe-area-inset-right));
  bottom: calc(var(--space-5) + env(safe-area-inset-bottom));
  z-index: var(--z-fab);
  width: var(--fab-size);
  height: var(--fab-size);
  display: grid;
  place-items: center;
  border-radius: var(--radius-fab);
  background: var(--accent);
  color: var(--on-accent);
  box-shadow: var(--shadow-fab);
  transition: transform 0.15s var(--ease);
}

.fab:active {
  transform: scale(0.96);
}

@media (hover: hover) {
  .fab:hover {
    color: var(--on-accent);
  }
}

@media (prefers-reduced-motion: reduce) {
  .fab {
    transition: none;
  }
}
</style>
