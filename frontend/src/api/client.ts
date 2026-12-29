/**
 * Fetch wrapper for the API. All calls of the frontend go through `api.*`.
 *
 * - Requests go to `<BASE_URL>api/...`; the hub (in dev the Vite proxy) strips the prefix.
 *   Identity comes from the hub, so there are no auth headers here.
 * - `401` means the hub session is gone: a short notice, then `/login?next=…`.
 * - Every error becomes an `ApiError` with a code. `errorMessage()` turns it into a sentence in the
 *   person's language. A failed fetch (backend down, offline) becomes `code: 'network'`.
 */
import { ERROR_CODES, type ApiErrorBody, type ErrorCode, type FieldError } from '@shared/base'
import { t } from '@/i18n'

export const API_BASE = `${import.meta.env.BASE_URL}api`

/** Delay between the notice and the login redirect, ms. */
const LOGIN_REDIRECT_DELAY_MS = 1500

export class ApiError extends Error {
  status: number
  code: ErrorCode | 'network' | 'unauthorized'
  /** Error per field of the request, for forms. */
  details: Record<string, FieldError>

  constructor(status: number, code: ApiError['code'], details: Record<string, FieldError> = {}) {
    super(code)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }

  get isNotFound(): boolean {
    return this.status === 404
  }
}

/** URL of an API path, e.g. for a download link. */
export function apiUrl(path: string): string {
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`
}

/** Hub login with the current location as `next`. */
export function loginUrl(): string {
  const { pathname, search, hash } = window.location
  return `/login?next=${encodeURIComponent(pathname + search + hash)}`
}

let unauthorizedNotice: (() => void) | null = null
let redirecting = false

/** Registers the notice shown right before the login redirect (once per page). */
export function onUnauthorized(notice: () => void): void {
  unauthorizedNotice = notice
}

/** True once the login redirect is under way: the "unsaved changes" guard must not block it. */
export function isRedirectingToLogin(): boolean {
  return redirecting
}

function redirectToLogin(): void {
  if (redirecting) return
  redirecting = true
  unauthorizedNotice?.()
  setTimeout(() => window.location.assign(loginUrl()), LOGIN_REDIRECT_DELAY_MS)
}

/** For a backend that answers with a sentence instead of a code. */
const CODE_OF_STATUS: Record<number, ErrorCode> = {
  400: 'bad_request',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  413: 'too_large',
}

/**
 * Turns a non-2xx answer into an ApiError. `parsed` is the JSON body or null. A 5xx without
 * `{ error }` comes from the proxy (Vite or the hub) when the backend is not running.
 */
export function errorFromResponse(status: number, parsed: unknown): ApiError {
  if (status === 401) {
    redirectToLogin()
    return new ApiError(401, 'unauthorized')
  }
  const body = (parsed && typeof parsed === 'object' ? parsed : {}) as Partial<ApiErrorBody>
  if (body.error) {
    const isCode = ERROR_CODES.includes(body.error)
    const code = isCode ? body.error : (CODE_OF_STATUS[status] ?? 'internal_error')
    return new ApiError(status, code, body.details)
  }
  return new ApiError(status, status >= 500 ? 'network' : 'internal_error')
}

function parseJson(text: string): unknown {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let response: Response
  try {
    response = await fetch(apiUrl(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      ...options,
    })
  } catch {
    throw new ApiError(0, 'network')
  }
  const parsed = parseJson(await response.text())
  if (!response.ok) throw errorFromResponse(response.status, parsed)
  return parsed as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown, options?: RequestInit) =>
    request<T>('PATCH', path, body, options),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  del: <T = null>(path: string) => request<T>('DELETE', path),
}

/** Sentence for any thrown value, in the language of the person. */
export function errorMessage(err: unknown): string {
  return t(err instanceof ApiError ? `error.${err.code}` : 'error.unknown')
}
