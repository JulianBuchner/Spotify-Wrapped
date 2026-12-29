<script setup lang="ts">
/**
 * Inline error with retry, shown instead of an empty screen whenever a load
 * fails.
 *
 *   <ErrorCard v-if="state.error.value" :message="state.error.value" @retry="state.run()" />
 */
import { t } from '@/i18n'
import AppIcon from './AppIcon.vue'

defineProps<{ message: string; title?: string; retryLabel?: string }>()

const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="error-card" role="alert">
    <div class="error-icon" aria-hidden="true">
      <AppIcon name="alert" :size="22" />
    </div>
    <div class="error-text">
      <strong>{{ title ?? t('error.title') }}</strong>
      <p>{{ message }}</p>
    </div>
    <button type="button" class="btn btn-secondary" @click="emit('retry')">
      <AppIcon name="refresh" :size="18" />
      {{ retryLabel ?? t('common.retry') }}
    </button>
  </div>
</template>

<style scoped>
.error-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--surface);
  border: 1px solid var(--danger-soft);
}

/* Never a box in a box. */
.card .error-card {
  padding: 0;
  border: 0;
  background: none;
}

.error-icon {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-md);
  background: var(--danger-soft);
  color: var(--danger);
  display: grid;
  place-items: center;
}

.error-text strong {
  display: block;
  margin-bottom: 2px;
}

.error-text p {
  color: var(--muted);
  font-size: var(--fs-md);
}

.btn {
  align-self: flex-start;
}

@media (min-width: 640px) {
  .error-card {
    flex-direction: row;
    align-items: center;
  }

  .error-text {
    flex: 1;
    min-width: 0;
  }

  .btn {
    align-self: center;
  }
}
</style>
