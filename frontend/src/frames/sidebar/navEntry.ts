import type { IconName } from '@/components/ui/icons'
import type { MessageKey } from '@/i18n'

/** One row of the navigation (src/nav.ts). */
export interface NavEntry {
  label: MessageKey
  icon: IconName
  to: string
  /** Number at the right end of the row; nothing for 0. */
  count?: () => number
}
