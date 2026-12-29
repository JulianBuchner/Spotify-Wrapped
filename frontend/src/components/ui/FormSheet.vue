<script setup lang="ts">
/**
 * Form in a sheet: the way to enter something in a one-pager, and for short forms on top of a page.
 * Every way out (X, Esc, the page behind, the back gesture, "Abbrechen") asks first when `dirty`.
 * After saving the parent closes it itself.
 *
 *   <FormSheet :open="open" :title="…" :dirty="dirty" :busy="busy" :errors="errors"
 *              @close="open = false" @save="save">
 *     <FormField v-slot="f" class="is-wide" …>…</FormField>
 *     <template #danger><button class="btn btn-danger-ghost">…</button></template>
 *   </FormSheet>
 *
 * The fields stand in the grid of `.form-fields`. `errors` are those of the server by field: a new
 * set moves the focus to the first one.
 */
import { nextTick, ref, useId, watch } from 'vue'
import type { FieldError } from '@shared/base'
import { useUnsavedGuard } from '@/composables/useUnsavedGuard'
import { t } from '@/i18n'
import BaseSheet from './BaseSheet.vue'

const props = defineProps<{
  open: boolean
  title: string
  /** There is input that is not stored. */
  dirty: boolean
  busy?: boolean
  errors?: Record<string, FieldError>
}>()

const emit = defineEmits<{ close: []; save: [] }>()

const { leave } = useUnsavedGuard(
  () => props.dirty,
  () => props.open,
)
const close = () => leave(() => emit('close'))

const id = useId()
const form = ref<HTMLFormElement | null>(null)

watch(
  () => props.errors,
  (errors) => {
    if (!Object.keys(errors ?? {}).length) return
    void nextTick(() => form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
  },
)
</script>

<template>
  <BaseSheet :open="open" :title="title" @close="close">
    <form :id="id" ref="form" class="form-fields" novalidate @submit.prevent="emit('save')">
      <slot />
    </form>
    <template #footer>
      <div v-if="$slots.danger" class="danger"><slot name="danger" /></div>
      <button type="button" class="btn" @click="close">{{ t('common.cancel') }}</button>
      <button type="submit" :form="id" class="btn btn-primary" :disabled="busy">
        {{ t(busy ? 'common.wait' : 'common.save') }}
      </button>
    </template>
  </BaseSheet>
</template>

<style scoped>
/* Apart from the two others, so nobody hits it by mistake. */
.danger {
  flex: none;
  margin-right: auto;
}
</style>
