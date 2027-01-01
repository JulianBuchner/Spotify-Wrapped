<script setup lang="ts">
/**
 * Narrows a search to the plays that count for the artist in the rankings, without those the artist
 * only features on. A field of the filter row, there as long as something is searched: without a text
 * it has nothing to do, and it must not stay on unseen.
 */
import { watch } from 'vue'
import { t } from '@/i18n'

/** The text the page really searches for, so the debounced one: both change at once then. */
const props = defineProps<{ search: string }>()
/** '1' or empty, as it stands in the address. */
const model = defineModel<string>({ required: true })

watch(
  () => !props.search.trim(),
  (isEmpty) => {
    if (isEmpty) model.value = ''
  },
  { immediate: true },
)
</script>

<template>
  <button
    v-if="search.trim()"
    type="button"
    class="chip"
    :aria-pressed="model === '1'"
    @click="model = model === '1' ? '' : '1'"
  >
    {{ t('filter.firstArtist') }}
  </button>
</template>
