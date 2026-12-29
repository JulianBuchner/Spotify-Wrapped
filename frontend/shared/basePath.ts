/** The path of the app behind the hub, for the server and the build. */

/**
 * `/App` → `/App/`, `` → `/` (the default). Only URL path characters
 * are allowed: Git Bash rewrites `BASE_PATH=/X/` to `C:/Program Files/Git/X/` (MSYS path
 * conversion), which would silently produce a broken build.
 */
export function normalizeBasePath(value: string | undefined): string {
  const trimmed = (value ?? '/').trim()
  if (!trimmed || trimmed === '/') return '/'
  if (!/^[A-Za-z0-9._~\-/]+$/.test(trimmed)) {
    throw new Error(
      `BASE_PATH "${trimmed}" is no URL path (Git Bash path conversion? use MSYS_NO_PATHCONV=1)`,
    )
  }
  const segments = trimmed.replace(/^\/|\/$/g, '').split('/')
  if (segments.some((s) => s === '' || s === '.' || s === '..')) {
    throw new Error(`BASE_PATH "${trimmed}" has an empty, "." or ".." segment`)
  }
  return `/${segments.join('/')}/`
}
