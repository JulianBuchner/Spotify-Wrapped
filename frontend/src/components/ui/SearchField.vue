<script setup lang="ts">
/**
 * Search field with its icon, at most 720 px wide. `placeholder` for a field that does something else
 * than search, like marking hits.
 */
import { t } from '@/i18n'
import AppIcon from './AppIcon.vue'

const model = defineModel<string>({ required: true })
defineProps<{ label: string; placeholder?: string }>()
</script>

<template>
  <div class="search-field" role="search">
    <AppIcon name="search" :size="18" />
    <input
      v-model="model"
      type="search"
      :placeholder="placeholder ?? t('common.search')"
      :aria-label="label"
      autocomplete="off"
      enterkeyhint="search"
    />
  </div>
</template>
