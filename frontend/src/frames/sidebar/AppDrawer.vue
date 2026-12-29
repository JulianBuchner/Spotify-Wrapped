<script setup lang="ts">
/**
 * Overlay drawer for < 1024 px. Opens from the menu button (`ui.drawerOpen`),
 * closes on Esc, backdrop click, the X button and every navigation. Focus
 * moves into the drawer and is trapped there while it is open.
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useOverlayEntry } from '@/composables/useOverlayEntry'
import { useRoute } from 'vue-router'
import { useUiStore } from '@/stores/ui'
import AppName from '@/components/shell/AppName.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'
import NavList from './NavList.vue'

const ui = useUiStore()
const route = useRoute()
const panel = ref<HTMLElement | null>(null)
let previouslyFocused: HTMLElement | null = null

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'

function close() {
  ui.toggleDrawer(false)
}

// Own history entry while open: the back gesture closes the drawer, not the screen.
useOverlayEntry(() => ui.drawerOpen, close)

function focusables(): HTMLElement[] {
  return Array.from(panel.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    close()
    return
  }
  if (e.key !== 'Tab') return
  const items = focusables()
  if (!items.length) return
  const first = items[0]!
  const last = items[items.length - 1]!
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}

watch(
  () => ui.drawerOpen,
  async (open) => {
    if (open) {
      previouslyFocused = document.activeElement as HTMLElement | null
      document.addEventListener('keydown', onKey)
      document.body.style.overflow = 'hidden'
      await nextTick()
      ;(focusables()[0] ?? panel.value)?.focus()
    } else {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previouslyFocused?.focus?.()
      previouslyFocused = null
    }
  },
)

watch(
  () => route.fullPath,
  () => close(),
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="ui.drawerOpen" class="drawer-backdrop" @click.self="close">
        <div
          ref="panel"
          class="drawer"
          role="dialog"
          aria-modal="true"
          :aria-label="t('nav.label')"
          tabindex="-1"
        >
          <div class="drawer-head">
            <AppName to="/" @click="close" />
            <button
              type="button"
              class="btn btn-ghost btn-icon drawer-close"
              :aria-label="t('nav.close')"
              @click="close"
            >
              <AppIcon name="close" :size="24" />
            </button>
          </div>
          <NavList @navigate="close" />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--z-drawer);
  background: var(--overlay);
}

.drawer {
  position: absolute;
  inset: 0 auto 0 0;
  width: min(86vw, 320px);
  display: flex;
  flex-direction: column;
  background: var(--surface);
  box-shadow: var(--shadow-pop);
  overflow-y: auto;
  padding-bottom: env(safe-area-inset-bottom);
  outline: none;
}

.drawer-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 8px 8px 4px 16px;
  min-height: var(--header-h);
}

.drawer-close {
  margin-left: auto;
}

.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 0.18s var(--ease);
}

.drawer-enter-active .drawer,
.drawer-leave-active .drawer {
  transition: transform 0.22s var(--ease);
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}

.drawer-enter-from .drawer,
.drawer-leave-to .drawer {
  transform: translateX(-24px);
}

@media (prefers-reduced-motion: reduce) {
  .drawer-enter-active,
  .drawer-leave-active,
  .drawer-enter-active .drawer,
  .drawer-leave-active .drawer {
    transition: none;
  }
}
</style>
