<script setup lang="ts">
/** Row of a ranking: place, name with a second line, and up to two values at the right end. */
defineProps<{
  rank?: number
  name: string
  sub?: string | null
  value: string
  note?: string
  /** 0 to 1: length of the bar below the name. */
  share?: number
}>()
</script>

<template>
  <div class="list-row">
    <span v-if="rank" class="rank muted small tabular">{{ rank }}</span>
    <span class="list-row-main">
      <span class="list-row-title" :title="name">{{ name }}</span>
      <span v-if="sub" class="list-row-sub" :title="sub">{{ sub }}</span>
      <span v-if="share !== undefined" class="bar" aria-hidden="true">
        <span :style="{ width: `${share * 100}%` }"></span>
      </span>
    </span>
    <span class="values tabular">
      <strong>{{ value }}</strong>
      <span v-if="note" class="muted xsmall">{{ note }}</span>
    </span>
  </div>
</template>

<style scoped>
.rank {
  flex: none;
  width: 20px;
  text-align: right;
}

.bar {
  height: 4px;
  margin-top: 2px;
  overflow: hidden;
  border-radius: var(--radius-xs);
  background: var(--track);
}

.bar > span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
}

.values {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  font-size: var(--fs-md);
  white-space: nowrap;
}

strong {
  font-weight: 600;
}
</style>
