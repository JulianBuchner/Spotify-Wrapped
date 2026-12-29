/**
 * ECharts in a Vue component, themed from the CSS tokens.
 *
 *   const el = ref<HTMLElement | null>(null)
 *   useChart(el, (theme, width) => ({ ...baseOption(theme), series: [...] }))
 *   <div ref="el" style="height: 220px" />
 *
 * `build` runs again whenever a reactive value it reads changes, after every change of theme or
 * accent and when the element's width changes; the new option replaces the old one. The chart is
 * disposed on unmount. The element needs an explicit height. Returns the width of the element, for a
 * height that depends on it. `on.click` gets the value of the clicked mark, `on.over` the index of
 * the series under the pointer, null when it leaves.
 */
import { onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { createChart, type ChartOption, type ECharts } from './echarts'
import { readChartTheme, type ChartTheme } from './theme'

export type { ChartOption, ChartTheme }

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function useChart(
  el: Ref<HTMLElement | null>,
  build: (theme: ChartTheme, width: number) => ChartOption,
  on: { click?: (value: number[]) => void; over?: (series: number | null) => void } = {},
): Readonly<Ref<number>> {
  const settings = useSettingsStore()
  const chart = shallowRef<ECharts | null>(null)
  const theme = shallowRef<ChartTheme | null>(null)
  const width = shallowRef(0)
  let observer: ResizeObserver | null = null

  onMounted(() => {
    const node = el.value!
    theme.value = readChartTheme(node)
    width.value = node.clientWidth
    chart.value = createChart(node)
    if (on.click) chart.value.on('click', ({ value }) => on.click!(value as number[]))
    if (on.over) {
      chart.value.on('mouseover', ({ seriesIndex }) => on.over!(seriesIndex ?? null))
      chart.value.on('mouseout', () => on.over!(null))
    }
    observer = new ResizeObserver(() => {
      // Hidden for a moment: nothing to draw.
      if (!node.clientWidth) return
      chart.value?.resize()
      width.value = node.clientWidth
    })
    observer.observe(node)
  })

  // data-theme and the accent are already set on <html> when this runs.
  watch(
    () => [settings.effectiveTheme, settings.accent],
    () => (theme.value = readChartTheme(el.value!)),
    { flush: 'post' },
  )

  let drawnWidth = 0
  watch(
    () => (theme.value && chart.value ? build(theme.value, width.value) : null),
    (option) => {
      if (!option) return
      // New data moves to its place, a new size does not.
      const resized = drawnWidth > 0 && drawnWidth !== width.value
      drawnWidth = width.value
      chart.value?.setOption(
        resized || reducedMotion() ? { ...option, animation: false } : option,
        { notMerge: true },
      )
    },
    { flush: 'post' },
  )

  onBeforeUnmount(() => {
    observer?.disconnect()
    chart.value?.dispose()
  })

  return width
}

export const axisLabel = (t: ChartTheme) => ({ color: t.muted, fontFamily: t.font, fontSize: 12 })

/** Fonts, tooltip box, no background. Spread it first. */
export function baseOption(t: ChartTheme): ChartOption {
  return {
    backgroundColor: 'transparent',
    textStyle: { fontFamily: t.font, color: t.muted, fontSize: 12 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: t.hover } },
      backgroundColor: t.tooltipBg,
      borderWidth: 0,
      padding: [8, 10],
      textStyle: { color: t.tooltipText, fontFamily: t.font, fontSize: 13 },
      confine: true,
    },
    animationDuration: 300,
  }
}
