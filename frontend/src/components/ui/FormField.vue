<script setup lang="ts">
/**
 * Label, control and message of one form field.
 *
 *   <FormField v-slot="field" :label="…" :error="errors.title">
 *     <input v-bind="field" v-model="form.title" class="input" />
 *   </FormField>
 *
 * `field` carries the id and the aria attributes. `group`: the control is a set of buttons with its
 * own accessible name, so the label is plain text.
 */
import { useId } from 'vue'
import type { FieldError } from '@shared/base'
import { t } from '@/i18n'

defineProps<{ label: string; hint?: string; error?: FieldError; group?: boolean }>()
const id = useId()
</script>

<template>
  <div class="field">
    <component :is="group ? 'span' : 'label'" class="label" :for="group ? undefined : id">
      {{ label }}
    </component>
    <slot
      :id="id"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="error || hint ? `${id}-note` : undefined"
    />
    <p v-if="error" :id="`${id}-note`" class="field-error">{{ t(`fieldError.${error}`) }}</p>
    <p v-else-if="hint" :id="`${id}-note`" class="muted small">{{ hint }}</p>
  </div>
</template>
