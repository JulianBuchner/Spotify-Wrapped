<script setup lang="ts">
/** One setting: name and explanation on the left, the control on the right (below on phones). */
defineProps<{ label: string; hint?: string }>()
</script>

<template>
  <div class="setting">
    <div class="text">
      <span class="name">{{ label }}</span>
      <span v-if="hint" class="muted small">{{ hint }}</span>
    </div>
    <div class="control"><slot /></div>
  </div>
</template>

<style scoped>
.setting {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-5);
}

.setting + .setting {
  padding-top: var(--space-4);
  border-top: 1px solid var(--divider);
}

.text {
  flex: 1 1 140px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.name {
  font-weight: 500;
}

.control {
  flex: 0 1 auto;
}

@media (max-width: 519px) {
  .control:has(> .segmented) {
    flex: 1 1 100%;
  }
}
</style>
