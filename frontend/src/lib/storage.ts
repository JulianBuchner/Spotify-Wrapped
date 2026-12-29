/** localStorage with the prefix of the app: behind the hub all apps share one origin. */
import { APP } from '@shared/app'

/** Null when missing or storage is unavailable. */
export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(APP.storagePrefix + key)
  } catch {
    return null
  }
}

/** Null removes the key. Fails silently (private mode): the value just does not persist. */
export function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(APP.storagePrefix + key)
    else localStorage.setItem(APP.storagePrefix + key, value)
  } catch {
    // Storage disabled.
  }
}
