<script setup lang="ts">
/** The mark of the app: tile in the accent colour with a dark mark (src/lib/appMark.ts). */
import { APP_MARK } from '@/mark'
</script>

<template>
  <span class="app-mark" aria-hidden="true">
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <component :is="shape.tag" v-for="(shape, i) in APP_MARK" :key="i" v-bind="shape.attrs" />
    </svg>
  </span>
</template>

<style scoped>
.app-mark {
  flex: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-md);
  background: var(--accent);
  color: var(--on-accent);
}
</style>
