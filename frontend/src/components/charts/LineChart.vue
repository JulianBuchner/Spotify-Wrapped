<script setup lang="ts">
/**
 * Lines over time. One line uses the accent with a light area below it, several the colours of
 * charts/series.ts. More than four are hard to follow. `null` is a gap: the line ends there and goes
 * on after it.
 *
 *   <LineChart :title="…" :lines="[{ name: '…', points: [[time, 12], [time, null]] }]" />
 *
 * With `counted` the axis has whole numbers instead of times, like the first to the 30th reading.
 * `reference` is a value to compare with, like the average, `marker` a point worth a note.
 */
import { computed, ref } from 'vue'
import { timeTicks } from '@/charts/timeTicks'
import { seriesColor, slotOf, type SeriesColor } from '@/charts/series'
import { tooltipBox } from '@/charts/tooltip'
import type { LineSeriesOption } from '@/charts/echarts'
import { axisLabel, baseOption, useChart, type ChartOption } from '@/charts/useChart'
import { formatNumber, formatTick, formatTime } from '@/i18n/format'
import ChartFrame from './ChartFrame.vue'

/** Milliseconds (or the number with `counted`) and the value then, oldest first. */
export type Point = [time: number, value: number | null]
export interface Line extends SeriesColor {
  name: string
  points: Point[]
}

const props = withDefaults(
  defineProps<{
    /** Name of the table for screen readers. */
    title: string
    lines: Line[]
    /** Least height. */
    height?: number
    /** Value with its unit, on the axis, in the tooltip and in the table. */
    format?: (value: number) => string
    /** Shorter for the axis, if the unit need not stand at every line. */
    axisFormat?: (value: number) => string
    /** Upper end of the axis, like 1 for shares. */
    max?: number
    /** Time in the tooltip and in the table; standard: the date, with the clock below two days. */
    timeName?: (time: number) => string
    /** The axis starts at 0. Off for values that only move a little, like a price. */
    fromZero?: boolean
    counted?: boolean
    reference?: { value: number; label: string }
    /** `at`: the time of a point of the first line. */
    marker?: { at: number; label: string }
  }>(),
  {
    height: 220,
    format: (value: number) => formatNumber(value),
    axisFormat: undefined,
    max: undefined,
    timeName: undefined,
    fromZero: true,
    reference: undefined,
    marker: undefined,
  },
)

/** From this distance on every point has room for a dot. */
const DOT_ROOM = 28
/** Room for one label below the axis. */
const LABEL_ROOM = 84
const NUMBER_ROOM = 44

const several = computed(() => props.lines.length > 1)
const times = computed(() =>
  [...new Set(props.lines.flatMap((line) => line.points.map(([time]) => time)))].sort(
    (a, b) => a - b,
  ),
)
const from = computed(() => times.value[0] ?? 0)
const to = computed(() => times.value.at(-1) ?? 0)
const least = computed(() =>
  Math.min(...times.value.slice(1).map((time, i) => time - times.value[i]!)),
)
const nameOf = (time: number) =>
  props.timeName?.(time) ??
  (props.counted ? formatNumber(time) : formatTime(time, to.value - from.value))

/** The first number and then round ones: 1, 5, 10, 15. */
function countTicks(max: number): number[] {
  const span = to.value - from.value
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((n) => span / n <= max) ?? span
  const round = Array.from({ length: Math.floor(to.value / step) + 1 }, (_, i) => i * step)
  return [from.value, ...round.filter((n) => n >= from.value + step / 2)]
}

const lookup = computed(() => props.lines.map((line) => new Map(line.points)))
const show = (value: number | null | undefined) => (value == null ? '–' : props.format(value))

/** A value between two gaps has no line, only a dot shows it. */
const alone = ({ points }: Line) =>
  points.filter(([, value], i) => {
    const before = points[i - 1]?.[1] ?? null
    const after = points[i + 1]?.[1] ?? null
    return value !== null && before === null && after === null
  })

const el = ref<HTMLElement | null>(null)

useChart(el, (t, width): ChartOption => {
  const base = baseOption(t)
  const colorOf = (i: number) =>
    several.value ? seriesColor(t, slotOf(props.lines[i]!, i)) : t.accent

  function tooltip(time: number): HTMLElement {
    if (!several.value) return tooltipBox(`${nameOf(time)}: ${show(lookup.value[0]?.get(time))}`)
    const rows = props.lines.flatMap(({ name }, i) =>
      lookup.value[i]!.has(time)
        ? [{ color: colorOf(i), text: `${name}: ${show(lookup.value[i]!.get(time))}` }]
        : [],
    )
    return tooltipBox(nameOf(time), rows)
  }

  const dot = { symbol: 'circle', symbolSize: 8 }
  // All lines or none, so that they look the same.
  const most = Math.max(...props.lines.map((line) => line.points.length))
  const showSymbol = width / most >= DOT_ROOM
  const { unit, ticks } = props.counted
    ? { unit: null, ticks: countTicks(width / NUMBER_ROOM) }
    : timeTicks(from.value, to.value, width / LABEL_ROOM, least.value)

  /** Readable on top of lines and areas. */
  const note = { ...axisLabel(t), textBorderColor: t.ground, textBorderWidth: 3 }
  const notes: LineSeriesOption[] = []
  if (props.reference) {
    const { value, label } = props.reference
    // At the end with more room between the line and the values, on the side without them.
    const all = props.lines.flatMap(({ points }) => points)
    const reach = (to.value - from.value) * 0.2
    const near = (end: number) =>
      all.flatMap(([time, y]) => (y !== null && Math.abs(time - end) <= reach ? [y - value] : []))
    const room = (ys: number[]) => Math.min(...ys.map(Math.abs))
    const isLeft = room(near(from.value)) > room(near(to.value))
    const ys = near(isLeft ? from.value : to.value)
    const isBelow = ys.filter((y) => y > 0).length > ys.length / 2
    const text = {
      show: true,
      position: isBelow ? ('bottom' as const) : ('top' as const),
      align: isLeft ? ('left' as const) : ('right' as const),
    }
    notes.push({
      type: 'line',
      data: [
        { value: [from.value, value], label: isLeft ? text : undefined },
        { value: [to.value, value], label: isLeft ? undefined : text },
      ],
      symbol: 'circle',
      symbolSize: 1,
      showSymbol: true,
      label: { ...note, show: false, formatter: label },
      lineStyle: { color: t.muted, width: 1 },
      itemStyle: { color: t.muted },
      silent: true,
    })
  }
  const marked = props.marker && lookup.value[0]?.get(props.marker.at)
  if (props.marker && marked != null) {
    const { at, label } = props.marker
    const place = (at - from.value) / (to.value - from.value)
    notes.push({
      type: 'line',
      data: [[at, marked]],
      symbol: 'circle',
      symbolSize: 11,
      showSymbol: true,
      itemStyle: { color: colorOf(0), borderColor: t.ground, borderWidth: 2 },
      // The text stands above the drawing, where no line crosses it.
      markLine: {
        silent: true,
        symbol: 'none',
        animation: false,
        lineStyle: { color: t.muted, width: 1, type: 'solid' },
        label: {
          ...axisLabel(t),
          color: t.text,
          fontWeight: 600,
          position: 'end',
          align: place < 0.3 ? 'left' : place > 0.7 ? 'right' : 'center',
          formatter: label,
        },
        data: [{ xAxis: at }],
      },
      silent: true,
    })
  }
  return {
    ...base,
    tooltip: {
      ...base.tooltip,
      axisPointer: { type: 'line', lineStyle: { color: t.border, type: 'solid' } },
      formatter: (params) => tooltip(([params].flat()[0]!.value as Point)[0]),
    },
    // 6 px at the ends, or the dots there are cut off.
    grid: { left: 0, right: 6, top: props.marker ? 26 : 10, bottom: 4, outerBoundsMode: 'same' },
    xAxis: {
      type: props.counted ? ('value' as const) : ('time' as const),
      min: from.value,
      max: to.value,
      axisLine: { lineStyle: { color: t.border } },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: {
        ...axisLabel(t),
        customValues: ticks,
        hideOverlap: true,
        formatter: (time: number) => (unit ? formatTick(time, unit) : formatNumber(time)),
      },
    },
    yAxis: {
      type: 'value',
      scale: !props.fromZero,
      max: props.max,
      interval: props.max && props.max / 4,
      splitNumber: 3,
      axisLabel: {
        ...axisLabel(t),
        formatter: (value: number) => (props.axisFormat ?? props.format)(value),
      },
      splitLine: { lineStyle: { color: t.divider } },
    },
    series: [
      ...props.lines.flatMap((line, i) => {
        const color = colorOf(i)
        const itemStyle = { color, borderColor: t.ground, borderWidth: 1 }
        return [
          {
            ...dot,
            type: 'line' as const,
            name: line.name,
            data: line.points,
            showSymbol,
            lineStyle: { color, width: 2, join: 'round' as const, cap: 'round' as const },
            itemStyle,
            areaStyle: several.value || !props.fromZero ? undefined : { color, opacity: 0.12 },
          },
          {
            ...dot,
            type: 'line' as const,
            data: alone(line),
            lineStyle: { width: 0 },
            itemStyle,
            silent: true,
          },
        ]
      }),
      ...notes,
    ],
  }
})

const rows = computed(() =>
  times.value.map((time) => ({
    name: nameOf(time),
    values: lookup.value.map((points) => show(points.get(time))),
  })),
)
</script>

<template>
  <ChartFrame
    :title="title"
    :legend="several ? lines.map((l, i) => ({ name: l.name, slot: slotOf(l, i) })) : undefined"
    :rows="rows"
  >
    <div class="plot" :style="{ minHeight: `${height}px` }" aria-hidden="true">
      <div ref="el" class="canvas"></div>
    </div>
  </ChartFrame>
</template>

<style scoped>
.plot {
  position: relative;
  flex: 1;
}

.canvas {
  position: absolute;
  inset: 0;
}
</style>
