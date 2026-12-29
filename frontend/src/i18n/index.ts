/**
 * Texts in German (default) and English, without a library. Those of every app are in ./shared.de.ts
 * and ./shared.en.ts, those of this app in ./de.ts and ./en.ts. A key missing in one language is a
 * type error.
 *
 *   <h1>{{ t('books.title') }}</h1>
 *   t('chips.remove', { name })            {name} in the text
 *   tn('books.count', list.length)         books.count.one / books.count.other, {count} inside
 *
 * `t` reads the reactive `locale`, so templates and computed values follow a change at once. Keep
 * the key, not the text, in constants outside of functions.
 */
import { ref } from 'vue'
import type { Locale } from '@shared/base'
import { de } from './de'
import { en } from './en'

export type MessageKey = keyof typeof de
export type Messages = Record<MessageKey, string>
/** Keys with a `.one` and a `.other` form. */
export type PluralKey = MessageKey extends infer K
  ? K extends `${infer B}.one`
    ? B
    : never
  : never

const MESSAGES: Record<Locale, Messages> = { de, en }

/** Set by the settings store. */
export const locale = ref<Locale>('de')

/** Language tag for Intl and `<html lang>`: numbers and dates the European way in both. */
export const INTL_LOCALE: Record<Locale, string> = { de: 'de-DE', en: 'en-GB' }

export function t(key: MessageKey, params: Record<string, string | number> = {}): string {
  return MESSAGES[locale.value][key].replace(/\{(\w+)\}/g, (all, name: string) =>
    name in params ? String(params[name]) : all,
  )
}

export function tn(
  key: PluralKey,
  count: number,
  params: Record<string, string | number> = {},
): string {
  const form = `${key}.${count === 1 ? 'one' : 'other'}` as MessageKey
  const shown = new Intl.NumberFormat(INTL_LOCALE[locale.value]).format(count)
  return t(form, { count: shown, ...params })
}
