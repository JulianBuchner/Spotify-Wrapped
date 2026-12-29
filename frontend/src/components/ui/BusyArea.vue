<script setup lang="ts">
/**
 * Content whose values change with a filter. The old ones stay while new ones are on their way, so a
 * fast answer shows nothing but the new values. After a quarter of a second a placeholder covers them.
 * The area keeps its size, nothing jumps. For the first load there is LoadState.vue.
 *
 *   <BusyArea :busy="busy" kind="rows">…</BusyArea>
 *
 * BoxCard.vue and StatTile.vue have it built in, as `busy`.
 */
withDefaults(
  defineProps<{
    busy: boolean
    /** Look of the placeholder: one area, or rows for a list. */
    kind?: 'block' | 'rows'
  }>(),
  { kind: 'block' },
)
</script>

<template>
  <div class="busy-area" :class="{ 'is-busy': busy }" :aria-busy="busy">
    <slot />
    <div v-if="busy" class="skeleton cover" :class="`is-${kind}`" aria-hidden="true"></div>
  </div>
</template>

<style scoped>
.busy-area {
  position: relative;
}

.is-busy > :deep(:not(.cover)) {
  animation: give-way 0.15s 0.25s both;
}

.cover {
  position: absolute;
  inset: 0;
  border-radius: var(--radius-sm);
  /* Until it shows, the content can still be used: `visibility` changes with the first frame. */
  animation: cover 0.15s 0.25s both;
}

.is-rows {
  mask: repeating-linear-gradient(#000 0 var(--touch), transparent 0 calc(var(--touch) + 8px));
}

@keyframes give-way {
  to {
    opacity: 0;
  }
}

@keyframes cover {
  from {
    opacity: 0;
    visibility: hidden;
  }
}
</style>
