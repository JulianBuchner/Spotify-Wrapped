<script setup lang="ts">
/**
 * Dialog container: bottom sheet on phones (drag-handle look, rounded top),
 * centred dialog from 640 px up. Closes on Esc, backdrop click and the X
 * button. Focus moves into the sheet, is trapped there and returns to the
 * opener on close. The page behind does not scroll while a sheet is open.
 *
 *   <BaseSheet :open="open" :title="t('filter.title')" @close="open = false">
 *     …form…
 *     <template #footer><button class="btn btn-primary" @click="save">…</button></template>
 *   </BaseSheet>
 *
 * Slots: `default` (scrolling body), `header` (replaces the title), `footer` (sticky actions).
 *
 * Accessible name: the dialog is always named. With `title` and no `header`
 * slot the visible <h2> names it. A `header` slot receives `{ titleId }`: put
 * it on the heading inside the slot and the dialog is labelled by it:
 *
 *   <template #header="{ titleId }"><h2 :id="titleId">{{ name }}</h2>…</template>
 *
 * When no element carries `titleId`, `label` (or else `title`) becomes the
 * `aria-label`.
 * Sheets may stack (a picker opened from a sheet): Esc closes only the top one.
 */
import { computed, nextTick, onBeforeUnmount, ref, useId, useSlots, watch } from 'vue'
import { useOverlayEntry } from '@/composables/useOverlayEntry'
import { t } from '@/i18n'
import AppIcon from './AppIcon.vue'

const props = defineProps<{
  open: boolean
  /** Dialog title (also its accessible name). */
  title?: string
  /** Accessible name when the visible title is missing or comes from the `header` slot without `titleId`. */
  label?: string
  /** Wider dialog on tablet/desktop (760 px instead of 520 px). */
  wide?: boolean
  /** Hide the X button (the sheet must then offer another way to close). */
  hideClose?: boolean
}>()

const emit = defineEmits<{ close: [] }>()

// Own history entry while open: the back gesture closes the sheet, not the screen.
useOverlayEntry(
  () => props.open,
  () => emit('close'),
)
const slots = useSlots()

const panel = ref<HTMLElement | null>(null)
const token = Symbol('sheet')
/** Place among the open sheets: the one opened last lies on top, wherever it stands in the page. */
const level = ref(0)
const titleId = `sheet-title-${useId()}`
let previouslyFocused: HTMLElement | null = null

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** An element with `titleId` exists in the panel (own <h2> or the header slot's heading). */
const hasTitleEl = ref(false)
const labelledBy = computed(() =>
  hasTitleEl.value || (props.title && !slots.header) ? titleId : undefined,
)
const ariaLabel = computed(() => (labelledBy.value ? undefined : (props.label ?? props.title)))

function checkTitleEl() {
  hasTitleEl.value = !!panel.value?.querySelector(`[id="${titleId}"]`)
}

function isTop(): boolean {
  return openSheets[openSheets.length - 1] === token
}

function focusables(): HTMLElement[] {
  return Array.from(panel.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  )
}

function onKey(e: KeyboardEvent) {
  if (!props.open || !isTop()) return
  if (e.key === 'Escape') {
    if (e.defaultPrevented) return // e.g. an open Combobox list
    e.stopPropagation()
    emit('close')
    return
  }
  if (e.key !== 'Tab') return
  const items = focusables()
  if (!items.length) {
    e.preventDefault()
    panel.value?.focus()
    return
  }
  const first = items[0]!
  const last = items[items.length - 1]!
  const active = document.activeElement
  if (e.shiftKey && (active === first || active === panel.value)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && active === last) {
    e.preventDefault()
    first.focus()
  }
}

async function register(open: boolean) {
  const idx = openSheets.indexOf(token)
  if (open && idx < 0) {
    level.value = openSheets.length
    openSheets.push(token)
    previouslyFocused = document.activeElement as HTMLElement | null
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    await nextTick()
    checkTitleEl()
    // First field or button inside the body, else the panel itself (not the X).
    const body = panel.value?.querySelector<HTMLElement>('.sheet-body')
    const target =
      body?.querySelector<HTMLElement>('[autofocus]') ??
      body?.querySelector<HTMLElement>(FOCUSABLE) ??
      panel.value
    target?.focus({ preventScroll: true })
  } else if (!open && idx >= 0) {
    openSheets.splice(idx, 1)
    document.removeEventListener('keydown', onKey)
    if (!openSheets.length) document.body.style.overflow = ''
    previouslyFocused?.focus?.({ preventScroll: true })
    previouslyFocused = null
  }
}

watch(
  () => props.open,
  (open) => void register(open),
  { immediate: true },
)

onBeforeUnmount(() => void register(false))
</script>

<script lang="ts">
/** Open sheets in opening order (shared by all instances). */
const openSheets: symbol[] = []
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div
        v-if="open"
        class="sheet-backdrop"
        :style="{ zIndex: `calc(var(--z-sheet) + ${level})` }"
        @click.self="emit('close')"
      >
        <div
          ref="panel"
          class="sheet"
          :class="{ 'sheet-wide': wide }"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="labelledBy"
          :aria-label="ariaLabel"
          tabindex="-1"
        >
          <div class="sheet-grip" aria-hidden="true"></div>
          <div v-if="title || $slots.header || !hideClose" class="sheet-head">
            <div class="sheet-head-main">
              <slot name="header" :title-id="titleId">
                <h2 v-if="title" :id="titleId" class="sheet-title">{{ title }}</h2>
              </slot>
            </div>
            <button
              v-if="!hideClose"
              type="button"
              class="btn btn-icon btn-ghost sheet-close"
              :aria-label="t('common.close')"
              @click="emit('close')"
            >
              <AppIcon name="close" :size="22" />
            </button>
          </div>
          <div class="sheet-body">
            <slot />
          </div>
          <div v-if="$slots.footer" class="sheet-footer">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  background: var(--overlay);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.sheet {
  width: 100%;
  max-height: 92dvh;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
  box-shadow: var(--shadow-sheet);
  padding-bottom: env(safe-area-inset-bottom);
  outline: none;
}

.sheet-grip {
  flex: none;
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--border);
  margin: 10px auto 2px;
}

.sheet-head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-1) var(--space-2) 0 var(--space-4);
}

.sheet-head-main {
  flex: 1;
  min-width: 0;
}

.sheet-title {
  font-size: var(--fs-xl);
}

.sheet-close {
  margin-left: auto;
  color: var(--muted);
}

.sheet-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: var(--space-3) var(--space-4) var(--space-5);
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sheet-footer {
  flex: none;
  padding: var(--space-3) var(--space-4) var(--space-4);
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

.sheet-footer :deep(.btn) {
  flex: 1;
}

@media (min-width: 640px) {
  .sheet-backdrop {
    align-items: center;
    padding: var(--space-6);
  }

  .sheet {
    width: min(100%, 520px);
    max-height: 86dvh;
    border-radius: var(--radius-lg);
    padding-bottom: 0;
    box-shadow: var(--shadow-pop);
  }

  .sheet-wide {
    width: min(100%, 760px);
  }

  .sheet-grip {
    display: none;
  }

  .sheet-head {
    padding: var(--space-3) var(--space-3) 0 var(--space-5);
  }

  .sheet-body {
    padding: var(--space-3) var(--space-5) var(--space-5);
  }

  .sheet-footer {
    padding: 0 var(--space-5) var(--space-5);
  }

  .sheet-footer :deep(.btn) {
    flex: none;
  }
}

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 0.18s var(--ease);
}

.sheet-enter-active .sheet,
.sheet-leave-active .sheet {
  transition: transform 0.22s var(--ease);
}

.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}

.sheet-enter-from .sheet,
.sheet-leave-to .sheet {
  transform: translateY(32px);
}

@media (prefers-reduced-motion: reduce) {
  .sheet-enter-active,
  .sheet-leave-active,
  .sheet-enter-active .sheet,
  .sheet-leave-active .sheet {
    transition: none;
  }
}
</style>
