/** All streams ever recorded, a quiet number at the bottom of the sidebar. */
import { api } from '@/api/client'
import { t } from '@/i18n'
import { streams } from '@/lib/plays'
import { useUiStore } from '@/stores/ui'

/** As often as the page "Zuletzt gehört" looks for new ones. */
const CHECK_MS = 60_000

async function check() {
  if (document.hidden) return
  try {
    const { count } = await api.get<{ count: number }>('/plays/count')
    useUiStore().navNote = () => t('nav.total', { streams: streams(count) })
  } catch {
    // The last number stays.
  }
}

export function watchTotal(): void {
  void check()
  setInterval(() => void check(), CHECK_MS)
  document.addEventListener('visibilitychange', () => void check())
}
