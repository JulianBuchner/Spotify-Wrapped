/**
 * Identity of this app. Also only of this app: the mark (src/mark.ts), the standard accent
 * (src/styles/accent.css), the texts (src/i18n/de.ts, en.ts) and the pages (src/routes.ts).
 */
export const APP = {
  /** Name in the sidebar, the header and the browser tab. */
  name: 'Anytime Wrapped',
  slug: 'anytime-wrapped',
  /** Prefix of all localStorage keys; the apps share one origin behind the hub. */
  storagePrefix: 'anytime-wrapped.',
  /** Port of the API without PORT in the environment. */
  port: 5000,
  /** Hub group that may use the app. */
  group: 'spotify',
} as const
