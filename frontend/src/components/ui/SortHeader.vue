<script setup lang="ts" generic="K extends string">
/** Column head of a `.table` that sorts by its column; a second click turns the order around. */
import AppIcon from './AppIcon.vue'

const props = defineProps<{ column: K }>()
const sort = defineModel<{ key: K; down: boolean }>({ required: true })

function toggle() {
  const active = sort.value.key === props.column
  sort.value = { key: props.column, down: active ? !sort.value.down : false }
}
</script>

<template>
  <th
    scope="col"
    :aria-sort="sort.key !== column ? undefined : sort.down ? 'descending' : 'ascending'"
  >
    <button type="button" class="sort" @click="toggle">
      <slot />
      <AppIcon
        :name="sort.down ? 'chevron-down' : 'chevron-up'"
        :size="14"
        :class="{ off: sort.key !== column }"
      />
    </button>
  </th>
</template>

<style scoped>
.sort {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 32px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font-weight: inherit;
}

[aria-sort] .sort {
  color: var(--text);
}

.off {
  visibility: hidden;
}

/* Numbers stay under the end of their head. */
.is-num .sort {
  flex-direction: row-reverse;
}

@media (pointer: coarse) {
  .sort {
    min-height: var(--touch);
  }
}
</style>
