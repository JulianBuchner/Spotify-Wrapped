<script setup lang="ts">
/** Hours or streams for several boxes of a page, a field of the filter row. */
import { t } from '@/i18n'

const model = defineModel<string>({ required: true })
</script>

<template>
  <select v-model="model" class="select" :aria-label="t('measure.label')">
    <option value="playtime">{{ t('measure.byPlaytime') }}</option>
    <option value="streams">{{ t('measure.byStreams') }}</option>
  </select>
</template>
