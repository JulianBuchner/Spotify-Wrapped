import { describe, expect, it } from 'vitest'
import { averageColor, hexToHsv, hsvAt, hsvToHex, wheelPoint } from './colorWheel'

describe('colour wheel', () => {
  it('converts in both directions', () => {
    expect(hsvToHex({ h: 0, s: 1, v: 1 })).toBe('#ff0000')
    expect(hsvToHex({ h: 120, s: 1, v: 0.5 })).toBe('#008000')
    expect(hsvToHex({ h: 240, s: 0.5, v: 1 })).toBe('#8080ff')
    for (const hex of ['#1f2d55', '#e3d2b4', '#722f37', '#0f3d2e', '#b57edc', '#ffffff']) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex)
    }
  })

  it('keeps hue and saturation that grey and black do not have', () => {
    const last = { h: 210, s: 0.6, v: 0.4 }
    expect(hexToHsv('#808080', last)).toMatchObject({ h: 210, s: 0 })
    expect(hexToHsv('#000000', last)).toEqual({ h: 210, s: 0.6, v: 0 })
  })

  it('finds the colour at a point and the point of a colour', () => {
    expect(hsvAt(0, -1, 1)).toEqual({ h: 0, s: 1, v: 1 })
    expect(hsvAt(0.5, 0, 1)).toEqual({ h: 90, s: 0.5, v: 1 })
    // Outside the wheel: the edge.
    expect(hsvAt(-3, 0, 0.5)).toEqual({ h: 270, s: 1, v: 0.5 })
    const { x, y } = wheelPoint({ h: 200, s: 0.7, v: 1 })
    const back = hsvAt(x, y, 1)
    expect(back.h).toBeCloseTo(200)
    expect(back.s).toBeCloseTo(0.7)
  })
})

describe('averageColor', () => {
  it('mixes the pixels like light and ignores transparent ones', () => {
    expect(averageColor([31, 45, 85, 255, 31, 45, 85, 255])).toBe('#1f2d55')
    // Black and white threads: brighter than the plain mean of the numbers (#808080).
    expect(averageColor([0, 0, 0, 255, 255, 255, 255, 255])).toBe('#bababa')
    expect(averageColor([255, 0, 0, 255, 0, 0, 255, 0])).toBe('#ff0000')
    expect(averageColor([1, 2, 3, 0])).toBeNull()
  })
})
