<script setup lang="ts">
/** Streams or hours, for one box. For a whole page there is MeasureSelect.vue. */
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import { t } from '@/i18n'
import type { Measure } from '@shared/types'

const model = defineModel<Measure>({ required: true })
</script>

<template>
  <SegmentedControl
    v-model="model"
    size="sm"
    :label="t('measure.label')"
    :options="[
      { value: 'streams', label: t('measure.streams') },
      { value: 'playtime', label: t('measure.playtime') },
    ]"
  />
</template>
