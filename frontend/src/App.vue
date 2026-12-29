<script setup lang="ts">
/** The frame (sidebar or one-pager) is the matched route, see src/routes.ts. */
import ToastStack from '@/components/shell/ToastStack.vue'
import UnsavedSheet from '@/components/shell/UnsavedSheet.vue'
import { t } from '@/i18n'
</script>

<template>
  <a class="skip-link" href="#main">{{ t('common.skip') }}</a>
  <RouterView />
  <UnsavedSheet />
  <ToastStack />
</template>

<style scoped>
.skip-link {
  position: absolute;
  left: var(--space-2);
  top: -100px;
  z-index: var(--z-popover);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  background: var(--accent);
  color: var(--on-accent);
  font-weight: 600;
}

.skip-link:focus {
  top: var(--space-2);
}
</style>
