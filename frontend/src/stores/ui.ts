/** State of the interface that nobody stores: drawer, toasts, online flag. */
import { defineStore } from 'pinia'
import { t } from '@/i18n'

export interface Toast {
  id: number
  text: string
  kind: 'info' | 'success' | 'error'
  action?: { label: string; onClick: () => void }
  /** What "Rückgängig" takes back, oldest first. */
  undo?: { steps: UndoStep[]; kind: UndoKind }
}

/** Takes one change back; null = it failed and the person knows (the result of useMutation's `run`). */
export type UndoStep = () => unknown
/** For the common text of several: "3 gelöscht" or "3 Änderungen". */
export type UndoKind = 'deleted' | 'changed'

export interface ToastOptions {
  kind?: Toast['kind']
  /** Default 3.5 s, errors 6 s. */
  timeoutMs?: number
  action?: Toast['action']
}

/** A state of the whole app that the person has to know, on every page until it is over. */
export interface Notice {
  /** `warning` = soon, `danger` = already does not work. */
  kind: 'warning' | 'danger'
  /** A function, so that it follows the language. */
  text: () => string
}

/** Time to notice the mistake and reach "Rückgängig". */
const UNDO_MS = 8000

let toastSeq = 0
const timers = new Map<number, ReturnType<typeof setTimeout>>()

export const useUiStore = defineStore('ui', {
  state: () => ({
    drawerOpen: false,
    toasts: [] as Toast[],
    notice: null as Notice | null,
    /** Quiet line at the bottom of the sidebar, like a total. A function, so that it stays current. */
    navNote: null as (() => string) | null,
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
  }),

  actions: {
    init() {
      window.addEventListener('online', () => (this.online = true))
      window.addEventListener('offline', () => (this.online = false))
    },

    toggleDrawer(open?: boolean) {
      this.drawerOpen = open ?? !this.drawerOpen
    },

    /** Shows a toast; returns its id (for `dismissToast`). */
    toast(text: string, options: ToastOptions = {}): number {
      const id = ++toastSeq
      this.toasts.push({ id, text, kind: options.kind ?? 'info', action: options.action })
      this.keepToast(id, options.timeoutMs ?? (options.kind === 'error' ? 6000 : 3500))
      return id
    },

    /** Lets a toast go after this time, counted from now. */
    keepToast(id: number, ms: number) {
      clearTimeout(timers.get(id))
      timers.set(
        id,
        setTimeout(() => this.dismissToast(id), ms),
      )
    },

    /**
     * After a change that happened at once: the toast offers "Rückgängig" for 8 seconds. Several in a
     * row share one toast ("3 gelöscht"), which takes all of them back.
     */
    undoToast(text: string, step: UndoStep, kind: UndoKind = 'changed') {
      const open = this.toasts.find((toast) => toast.undo)
      if (open?.undo) {
        const steps = [...open.undo.steps, step]
        open.undo = { steps, kind: open.undo.kind === kind ? kind : 'changed' }
        open.text = t(`undo.${open.undo.kind}`, { count: steps.length })
        this.keepToast(open.id, UNDO_MS)
        return
      }
      const id = this.toast(text, {
        timeoutMs: UNDO_MS,
        action: { label: t('common.undo'), onClick: () => void this.undo(id) },
      })
      this.toasts.find((toast) => toast.id === id)!.undo = { steps: [step], kind }
    },

    /** Newest first and one after the other: two changes of the same entry depend on the order. */
    async undo(id: number) {
      const steps = this.toasts.find((toast) => toast.id === id)?.undo?.steps ?? []
      this.dismissToast(id)
      let failed = false
      for (const step of [...steps].reverse()) failed = (await step()) === null || failed
      if (!failed) this.toast(t('undo.done'), { kind: 'success' })
    },

    dismissToast(id: number) {
      clearTimeout(timers.get(id))
      timers.delete(id)
      this.toasts = this.toasts.filter((toast) => toast.id !== id)
    },
  },
})
