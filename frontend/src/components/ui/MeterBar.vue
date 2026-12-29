<script setup lang="ts">
/** Share of a whole as a bar. The accent by default; a state colour only when it means a state. */
withDefaults(
  defineProps<{ value: number; max: number; label: string; kind?: 'accent' | 'success' }>(),
  { kind: 'accent' },
)
</script>

<template>
  <div
    class="meter"
    role="progressbar"
    :aria-label="label"
    :aria-valuenow="value"
    aria-valuemin="0"
    :aria-valuemax="max"
  >
    <span :class="`is-${kind}`" :style="{ width: `${max ? (value / max) * 100 : 0}%` }"></span>
  </div>
</template>

<style scoped>
.meter {
  height: 8px;
  overflow: hidden;
  border-radius: var(--radius-xs);
  background: var(--track);
}

.meter > span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  transition: width 0.25s var(--ease);
}

.meter > .is-success {
  background: var(--success);
}

@media (prefers-reduced-motion: reduce) {
  .meter > span {
    transition: none;
  }
}
</style>
