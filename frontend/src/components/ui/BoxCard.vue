<script setup lang="ts">
/**
 * Box with one topic: title at the top left, an action or a link at the top right (`#action`). In a
 * `.box-grid` it takes more columns with the class `span-2` or `span-all`.
 *
 *   <BoxCard :title="…" class="span-2">
 *     <template #action><RouterLink to="/verlauf">…</RouterLink></template>
 *     …
 *   </BoxCard>
 *
 * `busy`: new values are on their way. If that takes a moment, a placeholder covers the content, with
 * `busy-kind="rows"` for a list (BusyArea.vue). The head stays, so a switch that loads other values
 * belongs into `#action`. For the first load there is LoadState.vue inside of the box.
 */
import { useId } from 'vue'
import BusyArea from './BusyArea.vue'

defineProps<{
  title: string
  subtitle?: string
  busy?: boolean
  busyKind?: 'block' | 'rows'
}>()
const id = useId()
</script>

<template>
  <section class="card box" :aria-labelledby="id">
    <header class="head">
      <div class="text">
        <h2 :id="id">{{ title }}</h2>
        <p v-if="subtitle" class="muted xsmall">{{ subtitle }}</p>
      </div>
      <div v-if="$slots.action" class="action"><slot name="action" /></div>
    </header>
    <BusyArea class="body" :busy="busy" :kind="busyKind"><slot /></BusyArea>
  </section>
</template>

<style scoped>
.box,
.body {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.body {
  flex: 1 1 auto;
  min-height: 0;
}

.head {
  display: flex;
  /* A wide switch goes below the title instead of squeezing it. */
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}

.text {
  flex: 1 1 150px;
  min-width: 0;
}

/* A button is higher than the title: the head keeps its height, the button hangs in the middle. */
.action {
  flex: none;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: -11px 0;
  min-height: var(--touch);
  font-size: var(--fs-md);
}

/* Two lines of text need less of that. */
.text:has(p) + .action {
  margin: -3px 0;
}

/* A filled button is visible as a whole, so it keeps the distance to the edge of the box. */
.head:has(.btn-primary) {
  align-items: center;
}

.head:has(.btn-primary) .action {
  margin: 0;
  min-height: 0;
}

/* The text of a borderless button, not its touch area, ends with the box. */
.action :deep(.btn-ghost:last-child) {
  margin-right: calc(-1 * var(--space-3) - 1px);
}

.action :deep(a:not(.btn)) {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  min-width: var(--touch);
  min-height: var(--touch);
}
</style>
