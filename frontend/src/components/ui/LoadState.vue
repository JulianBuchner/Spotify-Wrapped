<script setup lang="ts">
/**
 * The four states of a view: loading, error with retry, empty, content.
 *
 *   <LoadState :ready="books.loaded" :error="books.error" :empty="!books.list.length"
 *              @retry="books.load()">
 *     <template #loading><SkeletonBlock kind="tiles" /></template>
 *     <template #empty><EmptyState …/></template>
 *     content
 *   </LoadState>
 *
 * Content that is there already stays visible while a reload fails.
 */
import ErrorCard from './ErrorCard.vue'
import SkeletonBlock from './SkeletonBlock.vue'

defineProps<{ ready: boolean; error: string | null; empty?: boolean }>()
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <ErrorCard v-if="error && !ready" :message="error" @retry="emit('retry')" />
  <slot v-else-if="!ready" name="loading"><SkeletonBlock /></slot>
  <slot v-else-if="empty" name="empty" />
  <slot v-else />
</template>
