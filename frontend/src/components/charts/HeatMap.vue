<script setup lang="ts">
/**
 * How much of something falls on which cell, in five steps of the accent: weekday and hour, or a
 * calendar. Empty cells have the lightest step, `null` is no cell at all.
 *
 * `squares` keeps the cells square, for a calendar with a column per week. A few columns become wider
 * and fill the width. Of too many columns the first ones are left out, so on a phone the calendar
 * starts later. For a few weeks a calendar reads better the other way round, a row per week.
 *
 *   <HeatMap :title="…" :rows="weekdays" :columns="hours" :values="values" :cell-name="…" />
 *
 * `hues` gives every row its own colour and counts its steps from its own highest value: for
 * comparing when something was, not how much. With `pickable` a row can be chosen (`v-model:picked`),
 * to show more about it next to the chart.
 */
import { computed, ref } from 'vue'
import { tooltipBox } from '@/charts/tooltip'
import { resolveColors, type ChartTheme } from '@/charts/theme'
import { axisLabel, baseOption, useChart, type ChartOption } from '@/charts/useChart'
import { t as text } from '@/i18n'
import { formatNumber } from '@/i18n/format'
import ChartFrame from './ChartFrame.vue'

const props = withDefaults(
  defineProps<{
    /** Name of the table for screen readers. */
    title: string
    rows: string[]
    /** Text below each column, '' for none. */
    columns: string[]
    /** `values[row][column]` */
    values: (number | null)[][]
    /** Name of a cell in the tooltip and in the table. */
    cellName: (row: number, column: number) => string
    format?: (value: number) => string
    squares?: boolean
    /** Least height of a cell; with `squares` all of them have the size that fits. */
    rowHeight?: number
    hues?: boolean
    pickable?: boolean
  }>(),
  { format: (value: number) => formatNumber(value), rowHeight: 28 },
)

/** Index of the chosen row. */
const picked = defineModel<number | null>('picked', { default: null })
const toggle = (row: number) => (picked.value = picked.value === row ? null : row)

const STEPS = [0, 1, 2, 3, 4]
/** Share of the colour in each step, like --heat-0 to -4. */
const STRENGTH = [0, 28, 50, 74, 100]
/** Room for the names of the columns. */
const BOTTOM = 22
const SQUARE = { min: 13, max: 22 }

/** Room for the names of the rows: a weekday or a date. */
const left = computed(() => {
  const longest = Math.max(...props.rows.map((name) => name.length))
  if (longest <= 3) return 34
  if (longest <= 7) return 58
  return Math.min(width.value < 480 ? 104 : 168, longest * 7 + 16)
})

const highest = (values: (number | null)[]) => Math.max(0, ...values.map((value) => value ?? 0))
const max = computed(() => highest(props.values.flat()))
const maxOf = computed(() => props.values.map((row) => (props.hues ? highest(row) : max.value)))
const stepOf = (value: number, row: number) =>
  value > 0 ? Math.ceil((value / maxOf.value[row]!) * 4) : 0

/** The hues go round once, without the last part, or the last row would be as red as the first. */
const hueOf = (row: number) => Math.round((row / Math.max(1, props.rows.length - 1)) * 300) + 10

/** Below this width of a cell its gap and corners are left out, only the rows stay apart. */
const THIN = 6

const el = ref<HTMLElement | null>(null)

const width = useChart(el, build, {
  click: ([, row]) => props.pickable && toggle(row!),
})

function build(t: ChartTheme): ChartOption {
  const base = baseOption(t)
  const { first, size } = layout.value
  const shown = props.columns.slice(first)
  const isThin = (width.value - left.value) / shown.length < THIN
  /** Colours by row and step, or by step for all rows. */
  const colors = props.hues
    ? resolveColors(
        el.value!,
        props.rows.flatMap((_, row) =>
          STEPS.map((step) =>
            step
              ? `color-mix(in oklab, oklch(var(--hue-l) var(--hue-c) ${hueOf(row)}) ${STRENGTH[step]}%, var(--surface))`
              : 'var(--heat-0)',
          ),
        ),
      )
    : STEPS.map((step) => t[`heat${step}` as 'heat0'])
  const colorAt = (row: number, step: number) => (props.hues ? row * STEPS.length : 0) + step
  const axis = {
    type: 'category' as const,
    axisLine: { show: false },
    axisTick: { show: false },
    splitArea: { show: false },
  }
  return {
    ...base,
    tooltip: {
      ...base.tooltip,
      trigger: 'item',
      formatter: (params) => {
        const [x, row] = [params].flat()[0]!.value as [number, number]
        const column = x + first
        return tooltipBox(
          `${props.cellName(row, column)}: ${props.format(props.values[row]![column]!)}`,
        )
      },
    },
    grid: {
      ...{ left: left.value, right: 0, top: 0, bottom: BOTTOM },
      outerBoundsMode: 'none',
    },
    xAxis: {
      ...axis,
      data: shown,
      axisLabel: { ...axisLabel(t), interval: 0, hideOverlap: true },
    },
    yAxis: {
      ...axis,
      data: props.rows,
      inverse: true,
      axisLabel: {
        ...axisLabel(t),
        show: !props.pickable,
        interval: size < 16 ? 1 : 0,
        // Short names have no room to spare for the dots of a cut one.
        width: left.value > 58 ? left.value - 8 : undefined,
        overflow: 'truncate',
      },
      // Above the cells: without gaps between them this keeps the rows apart.
      z: 3,
      splitLine: { show: isThin, lineStyle: { color: t.ground, width: 3 } },
    },
    visualMap: {
      type: 'piecewise',
      show: false,
      dimension: 2,
      pieces: colors.map((color, value) => ({ value, color })),
    },
    series: {
      type: 'heatmap',
      data: props.values.flatMap((row, y) =>
        row
          .slice(first)
          .flatMap((value, x) => (value === null ? [] : [[x, y, colorAt(y, stepOf(value, y))]])),
      ),
      itemStyle: isThin
        ? { borderWidth: 0 }
        : { borderColor: t.ground, borderWidth: 1, borderRadius: 3 },
      emphasis: { itemStyle: { borderColor: t.text, borderWidth: 1 } },
      cursor: props.pickable ? 'pointer' : 'default',
      // All cells at once, not in portions that one can watch.
      progressive: 0,
    },
  }
}

/** First column shown, height of a cell and of the whole drawing. */
const layout = computed(() => {
  const { length } = props.rows
  if (!props.squares) {
    return { first: 0, size: props.rowHeight, height: length * props.rowHeight + BOTTOM }
  }
  const room = Math.max(0, width.value - left.value)
  const count = Math.max(1, Math.min(props.columns.length, Math.floor(room / SQUARE.min)))
  const size = Math.min(SQUARE.max, Math.max(SQUARE.min, room / count))
  return { first: props.columns.length - count, size, height: length * size + BOTTOM }
})

const rowsWithValue = computed(() =>
  props.values.flatMap((row, r) =>
    row.flatMap((value, c) =>
      value ? [{ name: props.cellName(r, c), values: [props.format(value)] }] : [],
    ),
  ),
)
</script>

<template>
  <ChartFrame :title="title" :rows="rowsWithValue">
    <div
      class="plot"
      :class="{ grows: !squares }"
      :style="{ [squares ? 'height' : 'minHeight']: `${layout.height}px` }"
    >
      <div ref="el" class="canvas" aria-hidden="true"></div>
      <div
        v-if="pickable"
        class="names"
        role="group"
        :aria-label="title"
        :style="{ width: `${left}px`, bottom: `${BOTTOM}px` }"
      >
        <button
          v-for="(name, row) in rows"
          :key="row"
          type="button"
          :title="name"
          :aria-pressed="picked === row"
          @click="toggle(row)"
        >
          <span class="ellipsis">{{ name }}</span>
        </button>
      </div>
    </div>
    <p class="scale muted xsmall" aria-hidden="true">
      {{ text('chart.less') }}
      <span
        v-for="step in STEPS"
        :key="step"
        :style="{
          background: hues
            ? `color-mix(in oklab, var(--muted) ${STRENGTH[step]}%, var(--surface-2))`
            : `var(--heat-${step})`,
        }"
      ></span>
      {{ hues ? text('chart.moreInRow') : text('chart.more') }}
    </p>
  </ChartFrame>
</template>

<style scoped>
.plot {
  position: relative;
}

.grows {
  flex: 1;
}

.canvas {
  position: absolute;
  inset: 0;
}

.names {
  position: absolute;
  top: 0;
  left: 0;
  display: grid;
  grid-auto-rows: minmax(0, 1fr);
}

.names button {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-width: 0;
  padding: 0 var(--space-2) 0 0;
  border: 0;
  border-radius: var(--radius-xs);
  background: none;
  color: var(--text-2);
  font-size: var(--fs-xs);
  text-align: right;
}

.names button[aria-pressed='true'] {
  background: var(--accent-soft);
  color: var(--text);
  font-weight: 600;
}

@media (hover: hover) {
  .names button:hover {
    color: var(--text);
    text-decoration: underline;
  }
}

.scale {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}

.scale span {
  width: 12px;
  height: 12px;
  border-radius: 3px;
}

.scale span:first-of-type {
  margin-left: 4px;
}

.scale span:last-of-type {
  margin-right: 4px;
}
</style>
