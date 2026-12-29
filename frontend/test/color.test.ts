import { expect, it } from 'vitest'
import { isHexColor, parseHexColor } from '../shared/color.ts'

it('understands typed colours', () => {
  expect(parseHexColor(' #2F7DE0 ')).toBe('#2f7de0')
  expect(parseHexColor('2f7de0')).toBe('#2f7de0')
  expect(parseHexColor('#fA0')).toBe('#ffaa00')
  for (const text of ['', '#', '#12', '#12345', 'red', '#2f7de0ff', '#ggg']) {
    expect(parseHexColor(text), text).toBeNull()
  }
})

it('stores one form only', () => {
  expect(isHexColor('#2f7de0')).toBe(true)
  for (const value of ['#2F7DE0', '#fff', '2f7de0', null, 7]) expect(isHexColor(value)).toBe(false)
})
