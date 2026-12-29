<script setup lang="ts">
/**
 * One key figure: label, big number, optional explanation. A box of its own in a `.stat-grid`. `busy` as
 * in BoxCard.vue.
 */
import BusyArea from './BusyArea.vue'

defineProps<{ label: string; value: string; hint?: string; busy?: boolean }>()
</script>

<template>
  <div class="card stat">
    <span class="muted small">{{ label }}</span>
    <BusyArea class="values" :busy="busy">
      <strong class="num">{{ value }}</strong>
      <span v-if="hint" class="muted xsmall">{{ hint }}</span>
    </BusyArea>
  </div>
</template>

<style scoped>
.stat {
  container-type: inline-size;
}

.stat,
.values {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.num {
  /* A bit smaller in a narrow tile, so that a date or "26 h 14 min" fits into one line. */
  font-size: clamp(22px, 17cqi, var(--fs-3xl));
  line-height: 1.2;
}
</style>
