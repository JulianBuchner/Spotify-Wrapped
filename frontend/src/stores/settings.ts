/**
 * Settings: accent colour and language belong to the person and are stored on the server, the theme
 * belongs to the device (localStorage). The local copy of the person's settings only avoids a flash
 * of the standard colour and language at startup.
 */
import { defineStore } from 'pinia'
import { isHexColor } from '@shared/color'
import { LOCALES, type Locale, type UserSettings } from '@shared/base'
import { api, errorMessage } from '@/api/client'
import { INTL_LOCALE, locale, t } from '@/i18n'
import { applyAccent, type Theme } from '@/lib/accent'
import { applyFavicon } from '@/lib/appMark'
import { readStorage, writeStorage } from '@/lib/storage'
import { useUiStore } from './ui'

export type ThemeChoice = 'light' | 'dark' | 'system'

const THEME_KEY = 'theme'
const ACCENT_KEY = 'accent'
const LANGUAGE_KEY = 'language'

function readTheme(): ThemeChoice {
  const value = readStorage(THEME_KEY)
  return value === 'light' || value === 'system' ? value : 'dark'
}

function readAccent(): string | null {
  const value = readStorage(ACCENT_KEY)
  return isHexColor(value) ? value : null
}

function readLanguage(): Locale {
  const value = readStorage(LANGUAGE_KEY)
  return LOCALES.find((l) => l === value) ?? 'de'
}

const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null

/** The colour wheel reports every movement of the pointer. */
const SAVE_DELAY_MS = 400

/** Changes not sent yet. */
let pending: Partial<UserSettings> = {}
let timer: ReturnType<typeof setTimeout> | null = null
/** Changed on this page: an answer of `GET /settings` still under way is older. */
const touched = new Set<string>()

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    /** Dark is the default until the person picks something else. */
    theme: readTheme(),
    systemDark: media?.matches ?? true,
    /** Null = the standard of accent.css. */
    accent: readAccent(),
    language: readLanguage(),
  }),

  getters: {
    /** The theme actually shown. */
    effectiveTheme(state): Theme {
      if (state.theme === 'system') return state.systemDark ? 'dark' : 'light'
      return state.theme
    },
  },

  actions: {
    /** Call once before the app is mounted. */
    init() {
      this.show()
      void this.load()
      media?.addEventListener('change', (e) => {
        this.systemDark = e.matches
        this.show()
      })
      // Leaving right after a change (also through the hub link) must not lose it.
      window.addEventListener('pagehide', () => this.save())
    },

    /** Brings the page in line with the state. */
    show() {
      const root = document.documentElement
      root.dataset.theme = this.effectiveTheme
      root.lang = INTL_LOCALE[this.language].slice(0, 2)
      locale.value = this.language
      applyAccent(this.accent, this.effectiveTheme)
      applyFavicon(this.accent)
      const ground = getComputedStyle(root).getPropertyValue('--bg').trim()
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ground)
      writeStorage(THEME_KEY, this.theme)
      writeStorage(ACCENT_KEY, this.accent)
      writeStorage(LANGUAGE_KEY, this.language)
    },

    async load() {
      try {
        const settings = await api.get<UserSettings>('/settings')
        if (!touched.has('accentColor')) this.accent = settings.accentColor
        if (!touched.has('language')) this.language = settings.language
        this.show()
      } catch {
        // Not reachable: the settings of the last visit stay.
      }
    },

    setTheme(theme: ThemeChoice) {
      this.theme = theme
      this.show()
    },

    /** Null = standard. */
    setAccent(accent: string | null) {
      this.accent = accent
      this.change({ accentColor: accent })
    },

    setLanguage(language: Locale) {
      this.language = language
      this.change({ language })
    },

    /** Shows the change at once and stores it a moment later. */
    change(change: Partial<UserSettings>) {
      for (const key of Object.keys(change)) touched.add(key)
      pending = { ...pending, ...change }
      this.show()
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => this.save(), SAVE_DELAY_MS)
    },

    save() {
      if (timer) clearTimeout(timer)
      timer = null
      if (!Object.keys(pending).length) return
      const change = pending
      pending = {}
      api.patch<UserSettings>('/settings', change, { keepalive: true }).catch((err: unknown) => {
        const text = t('settings.notSaved', { reason: errorMessage(err) })
        useUiStore().toast(text, { kind: 'error' })
      })
    },
  },
})
