<script setup lang="ts">
/**
 * Confirmation, only for what cannot be undone (everything else happens at once and offers
 * `ui.undoToast`). The default slot can add details.
 *
 *   <ConfirmSheet :open="open" :title="…" :text="…" danger :confirm-label="…" :busy="busy"
 *                 @close="open = false" @confirm="remove()" />
 */
import { t } from '@/i18n'
import BaseSheet from './BaseSheet.vue'

defineProps<{
  open: boolean
  title: string
  text?: string
  confirmLabel?: string
  cancelLabel?: string
  /** Red confirm button (deleting). */
  danger?: boolean
  busy?: boolean
  /** Something is still missing in the slot: the confirm button waits. */
  blocked?: boolean
}>()

const emit = defineEmits<{ close: []; confirm: [] }>()
</script>

<template>
  <BaseSheet :open="open" :title="title" @close="emit('close')">
    <p v-if="text" class="confirm-text">{{ text }}</p>
    <slot />
    <template #footer>
      <button type="button" class="btn" :disabled="busy" @click="emit('close')">
        {{ cancelLabel ?? t('common.cancel') }}
      </button>
      <button
        type="button"
        class="btn"
        :class="danger ? 'btn-danger' : 'btn-primary'"
        :disabled="busy || blocked"
        @click="emit('confirm')"
      >
        {{ busy ? t('common.wait') : (confirmLabel ?? t('common.confirm')) }}
      </button>
    </template>
  </BaseSheet>
</template>

<style scoped>
.confirm-text {
  color: var(--text-2);
}
</style>
