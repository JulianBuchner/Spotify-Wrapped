<script setup lang="ts">
/**
 * Inline SVG icon (24 px grid, stroke = currentColor). Shapes in ./icons.ts.
 *
 *   <AppIcon name="film" />                    decorative, 20 px
 *   <AppIcon name="star-filled" :size="14" />
 *   <AppIcon name="info" label="Hinweis" />    with an accessible name
 */
import { computed } from 'vue'
import { ICONS, type IconName } from './icons'

const props = withDefaults(
  defineProps<{
    name: IconName
    size?: number
    /** Stroke width (default 2; 2.4 for small bold glyphs like the FAB plus). */
    stroke?: number
    /** Accessible name; without it the icon is decorative (aria-hidden). */
    label?: string
  }>(),
  { size: 20, stroke: 2, label: undefined },
)

const nodes = computed(() => ICONS[props.name] ?? [])
</script>

<script lang="ts">
export type { IconName } from './icons'
</script>

<template>
  <svg
    class="icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="stroke"
    stroke-linecap="round"
    stroke-linejoin="round"
    :aria-hidden="label ? undefined : 'true'"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    focusable="false"
  >
    <component :is="node.tag" v-for="(node, i) in nodes" :key="i" v-bind="node.attrs" />
  </svg>
</template>

<style scoped>
.icon {
  flex: none;
  display: inline-block;
  vertical-align: middle;
}
</style>
