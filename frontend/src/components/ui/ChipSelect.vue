<script setup lang="ts" generic="T extends string | number">
/**
 * Single-select chips. Selected chip = accent. A radio group.
 *
 *   <ChipSelect v-model="genre" :label="…" :options="genres" clearable />
 *
 * - `clearable`: tapping the selected chip deselects it (`null`).
 * - `visible`: show only the first N options plus a "More …" chip that shows
 *   the rest; a selected option beyond N is always shown.
 * - The default slot is rendered after the chips (e.g. an
 *   extra action).
 */
import { computed, ref } from 'vue'
import { t } from '@/i18n'
import type { ChipOption } from './options'

const props = withDefaults(
  defineProps<{
    modelValue: T | null
    options: readonly ChipOption<T>[]
    /** Accessible name of the group. */
    label: string
    clearable?: boolean
    /** Number of chips shown before "More …". */
    visible?: number
    moreLabel?: string
  }>(),
  { clearable: false, visible: undefined, moreLabel: undefined },
)

const emit = defineEmits<{ 'update:modelValue': [value: T | null] }>()

const expanded = ref(false)

const shown = computed(() => {
  if (!props.visible || expanded.value || props.options.length <= props.visible) {
    return props.options
  }
  const head = props.options.slice(0, props.visible)
  const selected = props.options.find((o) => o.value === props.modelValue)
  return selected && !head.includes(selected) ? [...head, selected] : head
})

const hasMore = computed(() => shown.value.length < props.options.length)

function select(option: ChipOption<T>) {
  if (option.value === props.modelValue) {
    if (props.clearable) emit('update:modelValue', null)
    return
  }
  emit('update:modelValue', option.value)
}
</script>

<template>
  <div class="chip-row" role="radiogroup" :aria-label="label">
    <button
      v-for="option in shown"
      :key="String(option.value)"
      type="button"
      class="chip"
      role="radio"
      :aria-checked="option.value === modelValue ? 'true' : 'false'"
      @click="select(option)"
    >
      {{ option.label }}
    </button>
    <button v-if="hasMore" type="button" class="chip chip-more" @click="expanded = true">
      {{ moreLabel ?? t('common.more') }}
    </button>
    <slot />
  </div>
</template>
