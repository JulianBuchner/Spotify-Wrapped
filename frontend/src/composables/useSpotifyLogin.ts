/**
 * Notice on every page: the Spotify login ends soon (a week before) or has ended. Without it nothing is
 * recorded, and the app would only look empty.
 */
import { api } from '@/api/client'
import { t } from '@/i18n'
import { formatDate } from '@/i18n/format'
import { toDay } from '@/lib/days'
import { useUiStore, type Notice } from '@/stores/ui'
import type { SpotifyStatus } from '@shared/types'

const DAY_MS = 86_400_000
export const WARN_DAYS = 7
/** A tab that stays open notices the new login. */
const CHECK_MS = 10 * 60_000

export function loginNotice(status: SpotifyStatus, now = Date.now()): Notice | null {
  const { loginExpired, since, expiresAt } = status
  const date = (iso: string) => formatDate(toDay(new Date(iso)))
  if (loginExpired && since) {
    return { kind: 'danger', text: () => t('login.expired', { date: date(since) }) }
  }
  if (expiresAt && Date.parse(expiresAt) - now < WARN_DAYS * DAY_MS) {
    return { kind: 'warning', text: () => t('login.endsSoon', { date: date(expiresAt) }) }
  }
  return null
}

async function check() {
  try {
    useUiStore().notice = loginNotice(await api.get<SpotifyStatus>('/spotify/status'))
  } catch {
    // Not reachable: the pages show their own errors.
  }
}

export function watchLogin(): void {
  void check()
  setInterval(() => void check(), CHECK_MS)
}
