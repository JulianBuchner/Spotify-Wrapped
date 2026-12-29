<script setup lang="ts">
/** "Wann ich höre": weekday and hour, on two pages. */
import { computed, ref } from 'vue'
import { query, useData, type Params } from '@/api/plays'
import HeatMap from '@/components/charts/HeatMap.vue'
import { useIsTablet } from '@/composables/useMediaQuery'
import { t } from '@/i18n'
import { weekdayNames } from '@/i18n/format'
import { amount } from '@/lib/plays'
import type { Measure, WeekHourCell } from '@shared/types'
import DataBox from './DataBox.vue'
import MeasureSwitch from './MeasureSwitch.vue'

const props = defineProps<{ params: Params }>()
const measure = ref<Measure>('streams')
const cells = useData<WeekHourCell[], Measure>(
  () => query('/record/week-hour-grid', { ...props.params, metric: measure.value }),
  () => measure.value,
)

const isTablet = useIsTablet()
/** Three hours in a column on phones, so that a finger can hit it. */
const band = computed(() => (isTablet.value ? 1 : 3))
/** `[weekday][hours]`, Monday first. */
const values = computed(() => {
  const grid = Array.from({ length: 7 }, () => new Array<number>(24 / band.value).fill(0))
  for (const { weekday, hour, value } of cells.data.value ?? []) {
    grid[(weekday + 6) % 7]![Math.floor(hour / band.value)]! += value
  }
  return grid
})
const columns = computed(() =>
  values.value[0]!.map((_, i) => ((i * band.value) % 3 ? '' : String(i * band.value))),
)
const cellName = (row: number, column: number) =>
  t('time.dayAndClock', {
    day: weekdayNames()[row]!,
    from: column * band.value,
    to: (column + 1) * band.value,
  })
</script>

<template>
  <DataBox
    :title="t('record.when')"
    :subtitle="t('record.whenHint')"
    :state="cells"
    :empty="!cells.data.value?.length"
  >
    <template #action><MeasureSwitch v-model="measure" /></template>
    <HeatMap
      :title="t('record.when')"
      :rows="weekdayNames()"
      :columns="columns"
      :values="values"
      :cell-name="cellName"
      :format="(value) => amount(value, cells.shown.value)"
    />
  </DataBox>
</template>
