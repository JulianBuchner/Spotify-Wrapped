/** Option of Combobox / ChipInput suggestions. */
export interface ComboOption {
  /** Server id when the option is a known record. */
  id?: number
  label: string
  /** Secondary text on the right, e.g. "12 Teile". */
  hint?: string
}
