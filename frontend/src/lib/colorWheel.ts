/**
 * Colour wheel and eyedropper as pure functions. The wheel is HSV: the angle is the hue
 * (0 = top, clockwise), the distance from the middle the saturation, a slider the brightness.
 */

export interface Hsv {
  /** Degrees, 0..360. */
  h: number
  /** 0..1 */
  s: number
  v: number
}

export const toHex = (rgb: readonly number[]) =>
  `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`

export const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

export function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6
    return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))
  }
  return toHex([channel(5), channel(3), channel(1)])
}

/** Grey has no hue and black no saturation either: those come from `last`, so nothing jumps. */
export function hexToHsv(hex: string, last: Hsv = { h: 0, s: 0, v: 0 }): Hsv {
  const [r, g, b] = channels(hex).map((n) => n / 255) as [number, number, number]
  const v = Math.max(r, g, b)
  const span = v - Math.min(r, g, b)
  if (v === 0) return { ...last, v }
  if (span === 0) return { h: last.h, s: 0, v }
  const sector =
    v === r ? ((g - b) / span + 6) % 6 : v === g ? (b - r) / span + 2 : (r - g) / span + 4
  return { h: sector * 60, s: span / v, v }
}

/** Position in the wheel, -1..1 from the middle (y downwards). */
export function wheelPoint({ h, s }: Hsv): { x: number; y: number } {
  const angle = (h * Math.PI) / 180
  return { x: Math.sin(angle) * s, y: -Math.cos(angle) * s }
}

/** Inverse of `wheelPoint`; a point outside counts as on the edge. */
export function hsvAt(x: number, y: number, v: number): Hsv {
  const h = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360
  return { h, s: Math.min(1, Math.hypot(x, y)), v }
}

/** The wheel at full brightness. */
export const WHEEL_BACKGROUND = [
  'radial-gradient(closest-side, #fff, rgba(255, 255, 255, 0))',
  'conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)',
].join(', ')

export const WHEEL_SHADE = '#000'

/** Track of the brightness slider. */
export const brightnessTrack = ({ h, s }: Hsv) =>
  `linear-gradient(to right, #000, ${hsvToHex({ h, s, v: 1 })})`

/**
 * Average of RGBA pixels, weighted like light mixes: threads and image noise blend into the
 * colour the eye sees from a distance. Null when everything is transparent.
 */
export function averageColor(pixels: ArrayLike<number>): string | null {
  const sum = [0, 0, 0]
  let weight = 0
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const alpha = pixels[i + 3]!
    weight += alpha
    for (let k = 0; k < 3; k++) sum[k]! += (pixels[i + k]! / 255) ** 2.2 * alpha
  }
  if (!weight) return null
  return toHex(sum.map((n) => 255 * (n / weight) ** (1 / 2.2)))
}
