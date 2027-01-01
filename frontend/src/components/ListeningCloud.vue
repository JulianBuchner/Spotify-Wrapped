<script setup lang="ts">
/**
 * Listening Cloud: a dot for every play, the date from left to right and the time of day from top to
 * bottom. Built for more than 200,000 plays: flat arrays, only the visible part is drawn, and dots
 * that would land on the same pixel are drawn once.
 *
 * Both directions zoom on their own: the wheel for the date, Shift and the wheel for the time of day,
 * two fingers in the direction they move apart, or `zoomX` and `zoomY` from outside. Dragging moves.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { t } from '@/i18n'
import { formatClock, formatDate } from '@/i18n/format'
import { dateLabel, dateTicks, hourLabel, hourTicks } from '@/lib/cloudAxis'
import { toDay } from '@/lib/days'
import { useSettingsStore } from '@/stores/settings'
import type { HistoryPoints } from '@shared/types'

const props = defineProps<{
  /** Ascending by time. */
  points: HistoryPoints
  /** Plays whose track or artist contains this text stand out. */
  mark?: string
  /** Look for `mark` only in the artist a play counts for. */
  firstArtist?: boolean
}>()
/** Zoom as 0 to 100, for a slider. */
const zoomX = defineModel<number>('zoomX', { default: 0 })
const zoomY = defineModel<number>('zoomY', { default: 0 })
const emit = defineEmits<{ marked: [count: number | null] }>()

const DAY_MS = 86_400_000
/** Room for the axes, and for half a dot at the other two edges. */
const M = { left: 46, right: 14, top: 12, bottom: 28 }
const MAX_X = 2000
/** One hour fills the height. */
const MAX_Y = 24
/** Share of the time shown that stays empty before the first and after the last play. */
const PAD = 0.02
const RADIUS = 2.6
/** From so many dots on they are squares: nobody sees the difference and they are drawn faster. */
const SQUARES_FROM = 30_000
/** Dots in one path. */
const CHUNK = 4000
const PICK_PX = 8

const settings = useSettingsStore()
const box = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const tooltip = ref<{ x: number; y: number; index: number } | null>(null)

/* ---- Plays --------------------------------------------------------------------------- */

/** Time of day of each play, 0 to 24, in the time zone of the device. */
let hours = new Float64Array(0)
/** 1 = marked; null = nothing to look for. */
let marked: Uint8Array | null = null
/** What `mark` is looked for in, in lower case, made with the first search. */
let words: string[] | null = null

function readPlays() {
  const { t: times } = props.points
  hours = new Float64Array(times.length)
  times.forEach((time, i) => {
    const date = new Date(time)
    hours[i] = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
  })
  words = null
  readMark()
}

/** Everyone on the track, so that a mark by any of them also shows in the tooltip. */
function artistsOf(index: number): string {
  const { artist, moreArtists } = props.points
  return [artist[index], moreArtists[index]].filter(Boolean).join(', ')
}

function readMark() {
  const text = props.mark?.trim().toLowerCase()
  if (!text) {
    marked = null
    return emit('marked', null)
  }
  const { track, artist, mainArtist } = props.points
  words ??= track.map((name, i) =>
    (props.firstArtist ? (mainArtist[i] ?? artist[i]!) : `${name}\n${artistsOf(i)}`).toLowerCase(),
  )
  marked = Uint8Array.from(words, (word) => (word.includes(text) ? 1 : 0))
  emit(
    'marked',
    marked.reduce((sum, hit) => sum + hit, 0),
  )
}

/** First play at `time` or later. */
function indexAt(time: number): number {
  const { t: times } = props.points
  let [low, high] = [0, times.length]
  while (low < high) {
    const middle = (low + high) >> 1
    if (times[middle]! < time) low = middle + 1
    else high = middle
  }
  return low
}

/* ---- View ---------------------------------------------------------------------------- */

let width = 1
let height = 1
/** Time at the left edge, and milliseconds per pixel when everything is visible. */
let from = 0
let fitScale = 1
/** Pixels per millisecond */
let scaleX = 1
/** Hour at the upper edge, and how often the height of a day fits into the plot. */
let top = 0
let factorY = 1

const plotW = () => Math.max(1, width - M.left - M.right)
const plotH = () => Math.max(1, height - M.top - M.bottom)
const scaleY = () => (plotH() / 24) * factorY
const xOf = (time: number) => M.left + (time - from) * scaleX
const yOf = (hour: number) => M.top + (hour - top) * scaleY()
const timeAt = (x: number) => from + (x - M.left) / scaleX
const hourAt = (y: number) => top + (y - M.top) / scaleY()

const limit = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const keepDay = () => (top = limit(top, 0, 24 - 24 / factorY))

function fitDates() {
  const { t: times } = props.points
  const first = times[0] ?? Date.now()
  const span = Math.max(times.at(-1)! - first || 0, DAY_MS)
  scaleX = fitScale = plotW() / (span * (1 + 2 * PAD))
  from = first - span * PAD
}

/** Slider and factor: the same way on the slider is the same factor. */
const toSlider = (factor: number, max: number) =>
  limit((100 * Math.log(factor)) / Math.log(max), 0, 100)
const toFactor = (slider: number, max: number) => max ** (slider / 100)

/** What the sliders were set to from in here: that is no wish of the person. */
let ownX = 0
let ownY = 0
function moved() {
  zoomX.value = ownX = toSlider(scaleX / fitScale, MAX_X)
  zoomY.value = ownY = toSlider(factorY, MAX_Y)
  tooltip.value = null
  schedule()
}

/** The date and the hour at this point stay where they are. */
function zoomAt(x: number, y: number, byX: number, byY: number) {
  const [time, hour] = [timeAt(x), hourAt(y)]
  scaleX = limit(scaleX * byX, fitScale / 2, fitScale * MAX_X)
  from = time - (x - M.left) / scaleX
  factorY = limit(factorY * byY, 1, MAX_Y)
  top = hour - (y - M.top) / scaleY()
  keepDay()
}

function moveBy(dx: number, dy: number) {
  from -= dx / scaleX
  top -= dy / scaleY()
  keepDay()
}

const centre = () => [M.left + plotW() / 2, M.top + plotH() / 2] as const
watch(zoomX, (value) => {
  if (value === ownX) return
  zoomAt(...centre(), (fitScale * toFactor(value, MAX_X)) / scaleX, 1)
  tooltip.value = null
  schedule()
})
watch(zoomY, (value) => {
  if (value === ownY) return
  zoomAt(...centre(), 1, toFactor(value, MAX_Y) / factorY)
  tooltip.value = null
  schedule()
})

function fit() {
  factorY = 1
  top = 0
  fitDates()
  moved()
}
defineExpose({ fit })

/* ---- Drawing --------------------------------------------------------------------------- */

let ctx: CanvasRenderingContext2D | null = null
/** The dots alone, opaque. They get see-through together, or they would be darker where two overlap. */
let layer: CanvasRenderingContext2D | null = null
let frame = 0
/** For each pixel the last pass that drew there. */
let drawn = new Int32Array(0)
let pass = 0

function schedule() {
  frame ||= requestAnimationFrame(() => {
    frame = 0
    draw()
  })
}

function drawDots(
  [first, last]: [number, number],
  wanted: 0 | 1 | null,
  { color, radius, alpha }: { color: string; radius: number; alpha: number },
) {
  if (!ctx || !layer) return
  const { t: times } = props.points
  const isWanted = (i: number) => wanted === null || marked![i] === wanted
  let count = 0
  for (let i = first; i < last; i++) if (isWanted(i)) count++
  const squares = count > SQUARES_FROM
  const perHour = scaleY()
  const [right, bottom] = [width - M.right + 3, M.top + plotH() + 3]

  layer.clearRect(0, 0, width, height)
  layer.fillStyle = color
  layer.beginPath()
  pass++
  let inPath = 0
  for (let i = first; i < last; i++) {
    if (!isWanted(i)) continue
    const x = M.left + (times[i]! - from) * scaleX
    const y = M.top + (hours[i]! - top) * perHour
    if (x < M.left - 3 || x > right || y < M.top - 3 || y > bottom) continue
    const pixel = (y | 0) * width + (x | 0)
    if (drawn[pixel] === pass) continue
    drawn[pixel] = pass
    if (squares) layer.rect(x - radius, y - radius, 2 * radius, 2 * radius)
    else {
      layer.moveTo(x + radius, y)
      layer.arc(x, y, radius, 0, 2 * Math.PI)
    }
    if (++inPath === CHUNK) {
      layer.fill()
      layer.beginPath()
      inPath = 0
    }
  }
  layer.fill()
  ctx.globalAlpha = alpha
  ctx.drawImage(layer.canvas, 0, 0, width, height)
  ctx.globalAlpha = 1
}

function draw() {
  if (!ctx || !canvas.value) return
  const style = getComputedStyle(canvas.value)
  const token = (name: string) => style.getPropertyValue(name).trim()
  ctx.clearRect(0, 0, width, height)
  ctx.lineWidth = 1
  ctx.strokeStyle = token('--border')
  ctx.fillStyle = token('--muted')
  ctx.font = `12px ${token('--font-body')}`

  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (const hour of hourTicks(top, top + 24 / factorY)) {
    const y = Math.round(yOf(hour)) + 0.5
    line(M.left, y, width - M.right, y)
    ctx.fillText(hourLabel(hour), M.left - 8, y)
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const { step, ticks } = dateTicks(timeAt(M.left), timeAt(width - M.right))
  // Every step has its line, but only those with room for it have a label.
  let end = -Infinity
  for (const time of ticks) {
    const x = Math.round(xOf(time)) + 0.5
    if (x < M.left - 1) continue
    line(x, M.top, x, height - M.bottom)
    const label = dateLabel(time, step)
    const half = ctx.measureText(label).width / 2
    if (x - half < end + 12 || x + half > width - 2) continue
    ctx.fillText(label, x, height - M.bottom + 8)
    end = x + half
  }

  const visible: [number, number] = [
    indexAt(timeAt(M.left - PICK_PX)),
    indexAt(timeAt(width - M.right + PICK_PX)),
  ]
  const accent = token('--accent')
  if (!marked) return drawDots(visible, null, { color: accent, radius: RADIUS, alpha: 0.62 })
  drawDots(visible, 0, { color: token('--muted'), radius: RADIUS, alpha: 0.28 })
  drawDots(visible, 1, { color: accent, radius: RADIUS * 1.7, alpha: 0.95 })
}

function line(x1: number, y1: number, x2: number, y2: number) {
  ctx!.beginPath()
  ctx!.moveTo(x1, y1)
  ctx!.lineTo(x2, y2)
  ctx!.stroke()
}

function resize() {
  const node = canvas.value
  if (!node || !box.value?.clientWidth) return
  const wasFitted = scaleX === fitScale
  ;[width, height] = [box.value.clientWidth, box.value.clientHeight]
  const ratio = window.devicePixelRatio || 1
  layer ??= document.createElement('canvas').getContext('2d')
  for (const context of [ctx, layer]) {
    if (!context) continue
    context.canvas.width = Math.round(width * ratio)
    context.canvas.height = Math.round(height * ratio)
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  drawn = new Int32Array(width * height)
  pass = 0
  // Untouched it shows everything in the new size too.
  if (wasFitted) fitDates()
  keepDay()
  tooltip.value = null
  draw()
}

/* ---- Mouse and fingers ------------------------------------------------------------------ */

/** The nearest play, if there is one within reach. */
function playAt(x: number, y: number): number | null {
  const { t: times } = props.points
  let best: number | null = null
  let nearest = PICK_PX ** 2
  for (let i = indexAt(timeAt(x - PICK_PX)); i < indexAt(timeAt(x + PICK_PX)); i++) {
    const distance = (xOf(times[i]!) - x) ** 2 + (yOf(hours[i]!) - y) ** 2
    if (distance >= nearest) continue
    nearest = distance
    best = i
  }
  return best
}

function showPlay({ x, y }: Point) {
  const index = playAt(x, y)
  tooltip.value = index === null ? null : { x, y, index }
}

interface Point {
  x: number
  y: number
}
const pointers = new Map<number, Point>()
const isDragging = ref(false)

const at = (e: MouseEvent): Point => {
  const rect = canvas.value!.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}

function down(e: PointerEvent) {
  if (e.button !== 0) return
  // The first one: a press that ended outside of the window may still be there.
  if (e.isPrimary) pointers.clear()
  pointers.set(e.pointerId, at(e))
  canvas.value!.setPointerCapture(e.pointerId)
  // There is no hovering with a finger.
  if (e.pointerType !== 'mouse' && pointers.size === 1) showPlay(at(e))
}

/** How far two fingers moved apart in one direction. Close together a pixel would be a big jump. */
const spread = (before: number, now: number) =>
  Math.abs(before) < 40 ? 1 : Math.abs(now) / Math.abs(before)

function move(e: PointerEvent) {
  const now = at(e)
  const before = pointers.get(e.pointerId)
  if (!before || !e.buttons) {
    pointers.delete(e.pointerId)
    isDragging.value = false
    if (e.pointerType === 'mouse') showPlay(now)
    return
  }
  // A finger never lies quite still.
  if (!isDragging.value && Math.hypot(now.x - before.x, now.y - before.y) < 3) return
  isDragging.value = true
  pointers.set(e.pointerId, now)
  const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1]
  if (other) {
    const byX = spread(before.x - other.x, now.x - other.x)
    const byY = spread(before.y - other.y, now.y - other.y)
    zoomAt(other.x, other.y, byX, byY)
  } else moveBy(now.x - before.x, now.y - before.y)
  moved()
}

function up(e: PointerEvent) {
  pointers.delete(e.pointerId)
  if (!pointers.size) isDragging.value = false
}

/** A lifted finger leaves too, but what it showed should stay. */
function leave(e: PointerEvent) {
  if (e.pointerType === 'mouse') tooltip.value = null
}

function wheel(e: WheelEvent) {
  e.preventDefault()
  const { x, y } = at(e)
  // Shift turns the wheel sideways in some browsers, and Firefox counts in lines.
  const factor = Math.exp(-(e.deltaY || e.deltaX) * (e.deltaMode ? 0.05 : 0.0015))
  if (e.shiftKey) zoomAt(x, y, 1, factor)
  else zoomAt(x, y, factor, 1)
  moved()
}

/* ---- Tooltip --------------------------------------------------------------------------- */

const play = computed(() => {
  if (!tooltip.value) return null
  const { index } = tooltip.value
  const { t: times, track, playlist } = props.points
  return {
    when: `${formatDate(toDay(new Date(times[index]!)))}, ${formatClock(times[index]!)}`,
    track: track[index],
    artist: artistsOf(index),
    from: playlist[index] ? t('cloud.from', { name: playlist[index]! }) : null,
  }
})
const tooltipEl = ref<HTMLElement | null>(null)
const tooltipSize = shallowRef({ width: 0, height: 0 })
watch(
  play,
  () => {
    const node = tooltipEl.value
    if (node) tooltipSize.value = { width: node.offsetWidth, height: node.offsetHeight }
  },
  { flush: 'post' },
)
/** Beside the pointer, on the side with room. */
const tooltipPlace = computed(() => {
  if (!tooltip.value) return {}
  const { x, y } = tooltip.value
  const size = tooltipSize.value
  const left = x + 14 + size.width > width - 8 ? Math.max(8, x - 14 - size.width) : x + 14
  const upper = y + 14 + size.height > height - 8 ? Math.max(8, y - 14 - size.height) : y + 14
  return { left: `${left}px`, top: `${upper}px` }
})

/* ---- Start and changes -------------------------------------------------------------------- */

let observer: ResizeObserver | null = null
onMounted(() => {
  ctx = canvas.value!.getContext('2d')
  canvas.value!.addEventListener('wheel', wheel, { passive: false })
  readPlays()
  observer = new ResizeObserver(resize)
  observer.observe(box.value!)
  resize()
  fit()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(frame)
})
watch(
  () => props.points,
  () => {
    readPlays()
    fit()
  },
)
watch(
  () => props.firstArtist,
  () => {
    words = null
    readMark()
    schedule()
  },
)
watch(
  () => props.mark,
  () => {
    readMark()
    schedule()
  },
)
// After <html> has the new theme, accent or language.
watch(() => [settings.effectiveTheme, settings.accent, settings.language], schedule, {
  flush: 'post',
})
</script>

<template>
  <div ref="box" class="cloud">
    <canvas
      ref="canvas"
      :class="{ 'is-dragging': isDragging }"
      role="img"
      :aria-label="t('cloud.hint')"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
      @pointerleave="leave"
    ></canvas>
    <div v-if="play" ref="tooltipEl" class="tooltip" :style="tooltipPlace">
      <span class="xsmall">{{ play.when }}</span>
      <strong>{{ play.track }}</strong>
      <span>{{ play.artist }}</span>
      <span v-if="play.from" class="xsmall">{{ play.from }}</span>
    </div>
  </div>
</template>

<style scoped>
.cloud {
  position: absolute;
  inset: 0;
}

canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  /* The page does not scroll here, every finger moves the cloud. */
  touch-action: none;
  user-select: none;
}

canvas.is-dragging {
  cursor: grabbing;
}

.tooltip {
  position: absolute;
  display: flex;
  flex-direction: column;
  max-width: min(280px, calc(100% - 16px));
  padding: 8px 10px;
  border-radius: var(--radius-xs);
  background: var(--toast-bg);
  color: var(--toast-text);
  font-size: var(--fs-sm);
  overflow-wrap: anywhere;
  pointer-events: none;
}
</style>
