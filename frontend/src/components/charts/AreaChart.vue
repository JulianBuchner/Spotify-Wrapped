<script setup lang="ts">
/**
 * What a whole is made of over time: stacked areas that always add up to 100 %. For amounts instead
 * of shares there are the stacked columns of BarChart.vue.
 *
 * It takes amounts and turns them into shares itself. Up to 15 series have their own colour, the
 * others go into one with `slot: REST` (`withRest(rows, MAX_AREAS)` in charts/series.ts). Pass them in
 * the order of their slots, neighbours have colours that are easy to tell apart. Steps without any
 * amount stay empty. A name stands in its area where it fits, the legend and the tooltip have all of
 * them. The area under the pointer stands out, also in the tooltip.
 *
 *   <AreaChart :title="…" :times="months" :series="[{ name: '…', values: [3, 5] }]" />
 *
 * `sections` names stretches of time above the drawing: phases, projects, seasons.
 */
import { computed, ref } from 'vue'
import { seriesColor, slotOf, type SeriesColor } from '@/charts/series'
import { toShares, widestSpots } from '@/charts/shares'
import { textOn, type ChartTheme } from '@/charts/theme'
import { timeTicks } from '@/charts/timeTicks'
import { tooltipBox } from '@/charts/tooltip'
import { axisLabel, baseOption, useChart, type ChartOption } from '@/charts/useChart'
import { formatPercent, formatTick, formatTime } from '@/i18n/format'
import ChartFrame from './ChartFrame.vue'

export interface AreaSeries extends SeriesColor {
  name: string
  /** One amount for each time. */
  values: number[]
}

/** It ends where the next one starts. */
export interface Section {
  /** Milliseconds */
  from: number
  label: string
  /** Second line, like the years. */
  note?: string
}

const props = withDefaults(
  defineProps<{
    /** Name of the table for screen readers. */
    title: string
    /** Milliseconds, evenly spaced, oldest first. */
    times: number[]
    /** The first one is at the bottom. */
    series: AreaSeries[]
    sections?: Section[]
    /** Least height. */
    height?: number
    /** Time in the tooltip and in the table; standard: the date. */
    timeName?: (time: number) => string
    /** Evens out jumps over so many steps, for a rough picture of a long time. */
    smooth?: number
  }>(),
  { sections: () => [], height: 300, timeName: undefined, smooth: 0 },
)

/** Room for one label below the axis. */
const LABEL_ROOM = 84
/** "100 %" on the left. */
const AXIS_ROOM = 44
const TOP = 10
const SECTION_TOP = 44
const BOTTOM = 26
/** Least height of an area for its name, and from this width on there are names at all. */
const NAME = { height: 22, from: 480 }

const shares = computed(() =>
  toShares(
    props.series.map((series) => series.values),
    props.smooth,
  ),
)
const nameOf = (time: number) => props.timeName?.(time) ?? formatTime(time, Infinity)
const show = (share: number | null) => (share === null ? '–' : formatPercent(share))

const el = ref<HTMLElement | null>(null)

/** Index of the area under the pointer, and the rows of the open tooltip by index. */
let over: number | null = null
let tooltipRows = new Map<number, HTMLElement>()
function markRow() {
  for (const [i, row] of tooltipRows) row.style.fontWeight = i === over ? '700' : ''
}

/** Beside the pointer and inside of the window: with many rows it is higher than the chart. */
function place([x, y]: [number, number], width: number, height: number): [number, number] {
  const chart = el.value!.getBoundingClientRect()
  const left = x + 16 + width > chart.width ? Math.max(0, x - 16 - width) : x + 16
  const lowest = window.innerHeight - chart.top - height - 8
  return [left, Math.max(8 - chart.top, Math.min(lowest, y - height / 2))]
}

const build = (t: ChartTheme, width: number): ChartOption => {
  const base = baseOption(t)
  const [from, to] = [props.times[0] ?? 0, props.times.at(-1) ?? 0]
  const plot = Math.max(1, width - AXIS_ROOM)
  const { unit, ticks } = timeTicks(from, to, width / LABEL_ROOM)
  const colorOf = (i: number) => seriesColor(t, slotOf(props.series[i]!, i))
  const top = props.sections.length ? SECTION_TOP : TOP

  function tooltip(index: number): HTMLElement {
    // From top to bottom, like the areas.
    const rows = props.series
      .map(({ name }, i) => ({ share: shares.value[i]![index]!, name, i }))
      .filter(({ share }) => share)
      .reverse()
    const box = tooltipBox(
      nameOf(props.times[index]!),
      rows.map(({ name, share, i }) => ({
        color: colorOf(i),
        text: `${name}: ${share < 0.005 ? '< ' + formatPercent(0.01) : formatPercent(share)}`,
      })),
    )
    // The first child is the time.
    tooltipRows = new Map(rows.map(({ i }, r) => [i, box.children[r + 1] as HTMLElement]))
    markRow()
    return box
  }

  const step = plot / Math.max(1, props.times.length - 1)
  const room = (el.value?.clientHeight || props.height) - top - BOTTOM
  const spots =
    width < NAME.from
      ? []
      : widestSpots(
          shares.value,
          props.series.map(({ name }) => (name.length * 7 + 12) / step),
          // The lines of the sections.
          props.sections.map((section) => props.times.findIndex((time) => time >= section.from)),
        )

  return {
    ...base,
    tooltip: {
      ...base.tooltip,
      axisPointer: { type: 'line', lineStyle: { color: t.text, type: 'solid' } },
      confine: false,
      position: (point, _params, _el, _rect, { contentSize: [w, h] }) =>
        place(point as [number, number], w, h),
      formatter: (params) => tooltip([params].flat()[0]!.dataIndex),
    },
    grid: { left: 0, right: 6, top, bottom: 4, outerBoundsMode: 'same' },
    xAxis: {
      type: 'time',
      min: from,
      max: to,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { show: false },
      // Only the area under the pointer stands out, not all at this time.
      axisPointer: { triggerEmphasis: false },
      axisLabel: {
        ...axisLabel(t),
        customValues: ticks,
        hideOverlap: true,
        formatter: (time: number) => formatTick(time, unit),
      },
    },
    yAxis: {
      type: 'value',
      max: 1,
      interval: 0.5,
      axisLabel: { ...axisLabel(t), formatter: (value: number) => formatPercent(value) },
      splitLine: { lineStyle: { color: t.divider } },
    },
    series: [
      ...props.series.map((series, i) => ({
        type: 'line' as const,
        name: series.name,
        stack: 'all',
        data: props.times.map((time, step) => [time, shares.value[i]![step]!]),
        smooth: 0.35,
        smoothMonotone: 'x' as const,
        symbol: 'none',
        // The gap between two areas.
        lineStyle: { color: t.ground, width: 1.5 },
        areaStyle: { color: colorOf(i), opacity: 1 },
        triggerEvent: true,
        emphasis: {
          focus: 'series' as const,
          areaStyle: { color: colorOf(i) },
          lineStyle: { color: t.ground, width: 1.5 },
        },
        blur: { areaStyle: { opacity: 0.3 }, lineStyle: { opacity: 1 } },
        markLine:
          i === 0 && props.sections.length
            ? {
                silent: true,
                symbol: 'none',
                animation: false,
                blur: { label: { opacity: 1 }, lineStyle: { opacity: 1 } },
                lineStyle: { color: t.text, width: 1, type: 'solid' as const },
                data: props.sections.map(({ from: start, label, note }, s) => {
                  const end = props.sections[s + 1]?.from ?? to
                  const free = (Math.min(end, to) - Math.max(start, from)) / (to - from)
                  return {
                    xAxis: Math.max(start, from),
                    label: {
                      // Less is only a letter or two.
                      show: free * plot > 72,
                      position: 'end' as const,
                      align: 'left' as const,
                      distance: [0, 4] as [number, number],
                      width: Math.max(0, free * plot - 8),
                      overflow: 'truncate' as const,
                      fontFamily: t.font,
                      formatter: `{name|${label}}${note ? `\n{note|${note}}` : ''}`,
                      rich: {
                        name: { color: t.text, fontSize: 12, fontWeight: 600, lineHeight: 16 },
                        note: { color: t.muted, fontSize: 11, lineHeight: 14 },
                      },
                    },
                  }
                }),
              }
            : undefined,
      })),
      {
        type: 'line' as const,
        data: spots.flatMap((spot, i) =>
          spot && spot.room * room >= NAME.height
            ? [
                {
                  value: [props.times[spot.at]!, spot.share],
                  label: { formatter: props.series[i]!.name, color: textOn(t, colorOf(i)) },
                },
              ]
            : [],
        ),
        symbol: 'circle',
        symbolSize: 1,
        showSymbol: true,
        lineStyle: { width: 0 },
        itemStyle: { color: 'transparent' },
        label: {
          show: true,
          position: 'inside' as const,
          fontFamily: t.font,
          fontSize: 12,
          fontWeight: 600,
        },
        // On a faded area they are hard to read, and the tooltip has them all.
        blur: { label: { opacity: 0 } },
        silent: true,
        z: 5,
      },
    ],
  }
}

useChart(el, build, {
  over: (series) => {
    over = series
    markRow()
  },
})

const rows = computed(() =>
  props.times.map((time, i) => ({
    name: nameOf(time),
    values: shares.value.map((row) => show(row[i]!)),
  })),
)
</script>

<template>
  <ChartFrame
    :title="title"
    :legend="series.map((s, i) => ({ name: s.name, slot: slotOf(s, i) }))"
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
