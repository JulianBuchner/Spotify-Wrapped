<script setup lang="ts">
/**
 * Heading of a screen (the page's only <h1>) with optional subtitle and an actions slot, which sits
 * to the right from 640 px up.
 *
 * Below 1024 px the app header already shows the title, so the <h1> is visually hidden there (still
 * read by screen readers).
 *
 *   <PageHeader :title="t('nav.books')" :subtitle="tn('books.count', n)">
 *     <template #actions><button class="btn">…</button></template>
 *   </PageHeader>
 */
import { computed, useSlots } from 'vue'

const props = defineProps<{
  title: string
  subtitle?: string
}>()

const slots = useSlots()

/** Nothing visible on phones: the header takes no space there. */
const bare = computed(() => !props.subtitle && !slots.actions && !slots.meta)
</script>

<template>
  <header class="page-header" :class="{ 'is-bare': bare }">
    <div class="page-header-text">
      <h1 class="page-title">{{ title }}</h1>
      <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>
      <slot name="meta" />
    </div>
    <div v-if="$slots.actions" class="page-header-actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.page-header {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.page-header.is-bare {
  display: contents;
}

.page-header-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.is-bare .page-header-text {
  display: contents;
}

/* Phones/tablets: the app header carries the title. */
.page-title {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  overflow-wrap: anywhere;
}

.subtitle {
  color: var(--muted);
  font-size: var(--fs-md);
}

.page-header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

@media (min-width: 640px) {
  .page-header:not(.is-bare) {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
  }

  /* Only in the row layout; in the bare (column) layout the basis became a 320 px height. */
  .page-header:not(.is-bare) .page-header-text {
    flex: 1 1 320px;
  }

  .page-header-actions {
    flex: 0 1 auto;
    justify-content: flex-end;
  }

  /* The text of a borderless button, not its touch area, ends with the page. */
  .page-header-actions :deep(.btn-danger-ghost:last-child),
  .page-header-actions :deep(.btn-ghost:last-child) {
    margin-right: calc(-1 * var(--space-4) - 1px);
  }
}

@media (min-width: 1024px) {
  .page-header.is-bare,
  .is-bare .page-header-text {
    display: flex;
  }

  .page-title {
    position: static;
    width: auto;
    height: auto;
    margin: 0;
    overflow: visible;
    clip: auto;
    white-space: normal;
  }
}
</style>
