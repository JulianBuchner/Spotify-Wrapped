/** Contract between backend and frontend that every app has. The rest is in ./types.ts. */

/**
 * Error codes of the API. The backend sends codes, the frontend turns them into a sentence in the
 * person's language (`error.<code>` in src/i18n).
 */
export const ERROR_CODES = [
  'bad_request',
  'forbidden',
  'not_found',
  'conflict',
  'too_large',
  'internal_error',
] as const
export type ErrorCode = (typeof ERROR_CODES)[number]

/** What is wrong with one field (`fieldError.<code>` in src/i18n). */
export const FIELD_ERRORS = ['required', 'too_long', 'invalid', 'out_of_range'] as const
export type FieldError = (typeof FIELD_ERRORS)[number]

export interface ApiErrorBody {
  error: ErrorCode
  /** English, for logs and developers. */
  message: string
  details?: Record<string, FieldError>
}

export const LOCALES = ['de', 'en'] as const
export type Locale = (typeof LOCALES)[number]

/** Settings of one person, on all devices. */
export interface UserSettings {
  /** `#rrggbb` in lower case; null = the standard accent of the app. */
  accentColor: string | null
  language: Locale
}
