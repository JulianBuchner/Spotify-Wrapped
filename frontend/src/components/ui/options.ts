/** Option types of the shared selection controls (import from here). */
import type { IconName } from './icons'

export type { ComboOption } from './combobox'

/** SegmentedControl option. */
export interface SegmentOption<V> {
  value: V
  label: string
  icon?: IconName
  /** Second line, e.g. a count. */
  hint?: string
  disabled?: boolean
}

/** ChipSelect option. */
export interface ChipOption<V> {
  value: V
  label: string
}
