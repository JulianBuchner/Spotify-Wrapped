/**
 * The theme chosen before the app moved to the shared design (2026-12), taken over once. The old key
 * stays: the dev tile of the hub runs on the same origin as the production app, which may still read it.
 */
import { readStorage, writeStorage } from './storage'

const OLD_KEY = 'anytime-wrapped-theme'

try {
  const theme = localStorage.getItem(OLD_KEY)
  if (theme && !readStorage('theme')) writeStorage('theme', theme)
} catch {
  // Storage disabled.
}
