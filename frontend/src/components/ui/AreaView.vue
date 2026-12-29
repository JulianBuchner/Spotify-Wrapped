<script setup lang="ts">
/**
 * One large area that fills the window below the title: a map, a cloud. The page has the class
 * `page-fill`. With the slot `list` a list stands beside it from 1024 px and scrolls on its own;
 * below that a switch shows one of the two. `tools` are icon buttons on the area.
 *
 *   <div class="page page-fill">
 *     <PageHeader …/>
 *     <AreaView :area-label="…" :list-label="…">
 *       <MyMap />
 *       <template #tools><button class="btn btn-icon" …/></template>
 *       <template #list>…</template>
 *     </AreaView>
 *   </div>
 */
import { computed, ref, useSlots } from 'vue'
import { useIsDesktop } from '@/composables/useMediaQuery'
import SegmentedControl from './SegmentedControl.vue'

defineProps<{
  /** Name of the area for screen readers and on the switch. */
  areaLabel: string
  listLabel?: string
}>()

const slots = useSlots()
const isDesktop = useIsDesktop()
const shown = ref<'area' | 'list'>('area')
const hasSwitch = computed(() => !!slots.list && !isDesktop.value)
</script>

<template>
  <SegmentedControl
    v-if="hasSwitch"
    v-model="shown"
    :label="areaLabel"
    :options="[
      { value: 'area', label: areaLabel },
      { value: 'list', label: listLabel ?? '' },
    ]"
  />
  <div class="panes" :class="{ 'has-list': $slots.list }">
    <div v-if="$slots.list && (isDesktop || shown === 'list')" class="list-pane">
      <slot name="list" />
    </div>
    <section v-if="!hasSwitch || shown === 'area'" class="area" :aria-label="areaLabel">
      <slot />
      <div v-if="$slots.tools" class="tools"><slot name="tools" /></div>
    </section>
  </div>
</template>

<style scoped>
.panes {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* Phones: from edge to edge and down to the end of the screen, below the round button. */
.area {
  --ground: var(--surface);

  position: relative;
  flex: 1 1 0;
  min-height: 320px;
  margin: 0 calc(-1 * var(--gutter));
  overflow: clip;
  border-top: 1px solid var(--border);
  background: var(--surface);
}

.list-pane {
  padding-bottom: calc(var(--fab-size) + 48px);
}

.tools {
  position: absolute;
  top: var(--space-3);
  right: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.tools :slotted(.btn) {
  border-color: var(--border);
  background: var(--raised);
}

@media (min-width: 1024px) {
  .panes {
    flex: 1 1 0;
    min-height: 420px;
  }

  .panes.has-list {
    display: grid;
    grid-template: minmax(0, 1fr) / clamp(300px, 28%, 380px) minmax(0, 1fr);
    gap: var(--space-6);
  }

  .area {
    min-height: 0;
    margin: 0;
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
  }

  /* Room for the ground of a row on hover, which reaches beyond the text. */
  .list-pane {
    margin-left: calc(-1 * var(--space-3));
    padding: 0 var(--space-3);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--border-strong) transparent;
  }
}
</style>
