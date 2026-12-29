<script setup lang="ts">
/** Colour wheel with a brightness slider; pointer and arrow keys (src/lib/colorWheel.ts). */
import { computed, ref, watch } from 'vue'
import { t } from '@/i18n'
import {
  brightnessTrack,
  hexToHsv,
  hsvAt,
  hsvToHex,
  WHEEL_BACKGROUND,
  WHEEL_SHADE,
  wheelPoint,
  type Hsv,
} from '@/lib/colorWheel'

/** Position at the start; `pick` only follows an input. */
const props = defineProps<{ hex: string }>()
const emit = defineEmits<{ pick: [hex: string] }>()

const wheel = ref<HTMLElement | null>(null)
// Kept apart from the hex value, which loses the hue of grey and black.
const color = ref<Hsv>(hexToHsv(props.hex))
watch(
  () => props.hex,
  (hex) => {
    if (hsvToHex(color.value) !== hex) color.value = hexToHsv(hex, color.value)
  },
)

const knob = computed(() => {
  const { x, y } = wheelPoint(color.value)
  return { left: `${(x + 1) * 50}%`, top: `${(y + 1) * 50}%`, background: hsvToHex(color.value) }
})

function set(next: Hsv) {
  color.value = next
  emit('pick', hsvToHex(next))
}

function onPointer(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  if (e.type === 'pointerdown') {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
    el.setPointerCapture(e.pointerId)
  } else if (!el.hasPointerCapture(e.pointerId)) return
  const rect = wheel.value!.getBoundingClientRect()
  const at = (value: number, start: number, size: number) => ((value - start) / size) * 2 - 1
  const [x, y] = [at(e.clientX, rect.left, rect.width), at(e.clientY, rect.top, rect.height)]
  // On black every colour looks the same: a tap on the wheel brings the light back.
  set(hsvAt(x, y, color.value.v < 0.05 ? 1 : color.value.v))
}

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-3, 0],
  ArrowRight: [3, 0],
  ArrowUp: [0, 0.02],
  ArrowDown: [0, -0.02],
}

function onKey(e: KeyboardEvent) {
  const step = KEYS[e.key]
  if (!step) return
  e.preventDefault()
  const { h, s, v } = color.value
  set({ h: (h + step[0] + 360) % 360, s: Math.min(1, Math.max(0, s + step[1])), v })
}

const brightness = computed({
  get: () => Math.round(color.value.v * 100),
  set: (value) => set({ ...color.value, v: value / 100 }),
})
</script>

<template>
  <div class="wheel-block">
    <div class="wheel-space">
      <div
        ref="wheel"
        class="wheel"
        :style="{ background: WHEEL_BACKGROUND }"
        tabindex="0"
        role="group"
        :aria-label="t('color.wheel')"
        @pointerdown="onPointer"
        @pointermove="onPointer"
        @keydown="onKey"
      >
        <span class="shade" :style="{ background: WHEEL_SHADE, opacity: 1 - color.v }"></span>
        <span class="knob" :style="knob"></span>
      </div>
    </div>
    <input
      v-model.number="brightness"
      class="brightness"
      :style="{ '--track': brightnessTrack(color) }"
      type="range"
      min="0"
      max="100"
      :aria-label="t('color.brightness')"
    />
  </div>
</template>

<style scoped>
.wheel-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  height: 100%;
}

.wheel-space {
  container-type: size;
  display: grid;
  place-items: center;
  flex: 1;
  width: 100%;
  min-height: 0;
}

.wheel {
  position: relative;
  width: min(100cqw, 100cqh);
  aspect-ratio: 1;
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--border-strong);
  cursor: crosshair;
  touch-action: none;
}

.shade {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  pointer-events: none;
}

.knob {
  position: absolute;
  width: 26px;
  height: 26px;
  margin: -13px 0 0 -13px;
  border: 3px solid var(--glass-text);
  border-radius: 50%;
  box-shadow: 0 0 0 1.5px var(--viewer-shade);
  pointer-events: none;
}

/* The line is 14 px high, the area to grab 44 px. */
.brightness {
  appearance: none;
  flex: none;
  width: min(100%, 360px);
  height: var(--touch);
  margin: 0;
  background: transparent;
  cursor: pointer;
}

.brightness::-webkit-slider-runnable-track {
  height: 14px;
  border-radius: 7px;
  background: var(--track);
  box-shadow: 0 0 0 1px var(--border-strong);
}

.brightness::-moz-range-track {
  height: 14px;
  border-radius: 7px;
  background: var(--track);
  box-shadow: 0 0 0 1px var(--border-strong);
}

.brightness::-webkit-slider-thumb {
  appearance: none;
  width: 26px;
  height: 26px;
  margin-top: -6px;
  border: 3px solid var(--glass-text);
  border-radius: 50%;
  background: transparent;
  box-shadow: 0 0 0 1.5px var(--viewer-shade);
}

.brightness::-moz-range-thumb {
  box-sizing: border-box;
  width: 26px;
  height: 26px;
  border: 3px solid var(--glass-text);
  border-radius: 50%;
  background: transparent;
  box-shadow: 0 0 0 1.5px var(--viewer-shade);
}
</style>
