<script setup lang="ts" generic="T extends string | number">
/**
 * Segmented control. Equal columns, selected = raised.
 * A radio group: ←/→ move the selection.
 *
 *   <SegmentedControl v-model="language" :label="…" :options="[
 *     { value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' },
 *   ]" />
 *
 * `hint` renders a second line (e.g. a count).
 * `size="sm"`: compact (columns as wide as their label, smaller text), e.g.
 * two toggles side by side in a card header; buttons stay 44 px high on
 * touch screens (coarse pointer).
 */
import { ref } from 'vue'
import AppIcon from './AppIcon.vue'
import type { SegmentOption } from './options'

const props = defineProps<{
  modelValue: T
  options: readonly SegmentOption<T>[]
  /** Accessible name of the group. */
  label: string
  size?: 'md' | 'sm'
}>()

const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

const buttons = ref<HTMLButtonElement[]>([])

function select(option: SegmentOption<T>) {
  if (option.disabled) return
  if (option.value !== props.modelValue) emit('update:modelValue', option.value)
}

function move(from: number, step: number) {
  const n = props.options.length
  for (let i = 1; i <= n; i++) {
    const idx = (from + step * i + n) % n
    const option = props.options[idx]!
    if (!option.disabled) {
      select(option)
      buttons.value[idx]?.focus()
      return
    }
  }
}

function onKeydown(e: KeyboardEvent, index: number) {
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault()
    move(index, 1)
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault()
    move(index, -1)
  }
}
</script>

<template>
  <div
    class="segmented"
    :class="{ 'segmented-sm': size === 'sm' }"
    role="radiogroup"
    :aria-label="label"
  >
    <button
      v-for="(option, i) in options"
      :key="String(option.value)"
      ref="buttons"
      type="button"
      role="radio"
      :class="{ 'has-hint': option.hint }"
      :aria-checked="option.value === modelValue ? 'true' : 'false'"
      :tabindex="option.value === modelValue ? 0 : -1"
      :disabled="option.disabled"
      @click="select(option)"
      @keydown="onKeydown($event, i)"
    >
      <AppIcon v-if="option.icon" :name="option.icon" :size="16" />
      <span class="seg-label">{{ option.label }}</span>
      <span v-if="option.hint" class="seg-hint">{{ option.hint }}</span>
    </button>
  </div>
</template>

<style scoped>
.segmented > button:has(.icon) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.segmented > button.has-hint {
  min-height: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  font-size: 14px;
}

.seg-label {
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.seg-hint {
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.segmented > button[aria-checked='true'] .seg-hint {
  color: var(--accent-ink);
}

.segmented-sm {
  grid-auto-columns: auto;
  padding: 2px;
}

.segmented-sm > button {
  min-height: 34px;
  padding: 0 10px;
  font-size: var(--fs-xs);
}

@media (pointer: coarse) {
  .segmented-sm > button {
    min-height: var(--touch);
  }
}

.segmented > button:disabled {
  opacity: 0.45;
}
</style>
