import { describe, expect, it } from 'vitest'
import { loginNotice } from './useSpotifyLogin'

const status = { loginExpired: false, since: null, expiresAt: '2027-06-26T19:00:00.000Z' }
const at = (iso: string) => loginNotice(status, Date.parse(iso))

describe('notice about the Spotify login', () => {
  it('comes a week before the end', () => {
    expect(at('2027-06-19T18:00:00Z')).toBeNull()
    const notice = at('2027-06-19T20:00:00Z')
    expect(notice?.kind).toBe('warning')
    expect(notice?.text()).toContain('26.06.2027')
  })

  it('says since when nothing is recorded', () => {
    const since = '2026-12-26T10:37:00.000Z'
    const notice = loginNotice({ loginExpired: true, since, expiresAt: null })
    expect(notice?.kind).toBe('danger')
    expect(notice?.text()).toContain('26.12.2026')
  })

  it('stays away when nobody knows when the login started', () => {
    expect(loginNotice({ loginExpired: false, since: null, expiresAt: null })).toBeNull()
  })
})
