<script setup lang="ts">
/** Toast stack (`ui.toasts`): bottom centre above the round button. */
import { t as text } from '@/i18n'
import { useUiStore, type Toast } from '@/stores/ui'
import AppIcon from '@/components/ui/AppIcon.vue'

const ui = useUiStore()

function runAction(t: Toast) {
  t.action?.onClick()
  ui.dismissToast(t.id)
}
</script>

<template>
  <div class="toast-stack" role="status" aria-live="polite" aria-atomic="false">
    <TransitionGroup name="toast">
      <div v-for="t in ui.toasts" :key="t.id" class="toast" :class="`is-${t.kind}`">
        <AppIcon v-if="t.kind === 'success'" name="check" :size="18" />
        <AppIcon v-else-if="t.kind === 'error'" name="alert" :size="18" />
        <span class="toast-text">{{ t.text }}</span>
        <button v-if="t.action" type="button" class="toast-action" @click="runAction(t)">
          {{ t.action.label }}
        </button>
        <button
          type="button"
          class="toast-close"
          :aria-label="text('common.dismiss')"
          @click="ui.dismissToast(t.id)"
        >
          <AppIcon name="close" :size="16" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  left: 50%;
  /* Above the round button, and above the buttons of an open sheet. */
  bottom: calc(var(--fab-size) + 40px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: var(--z-toast);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  width: min(calc(100vw - 32px), 460px);
  pointer-events: none;
}

.toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  max-width: 100%;
  padding: 2px 4px 2px 16px;
  border-radius: var(--radius-lg);
  background: var(--toast-bg);
  color: var(--toast-text);
  box-shadow: var(--shadow-pop);
  font-size: var(--fs-md);
  font-weight: 500;
}

.toast.is-error {
  background: var(--danger);
  color: var(--on-danger);
}

.toast.is-success {
  background: var(--success);
  color: var(--on-success);
}

.toast-text {
  flex: 1;
  min-width: 0;
}

.toast-action {
  min-height: var(--touch);
  padding: 6px 12px;
  border: 0;
  border-radius: var(--radius-sm);
  background: color-mix(in oklab, currentColor 16%, transparent);
  color: inherit;
  font-weight: 700;
}

.toast-close {
  display: grid;
  place-items: center;
  width: var(--touch);
  height: var(--touch);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: inherit;
  opacity: 0.8;
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s var(--ease),
    transform 0.2s var(--ease);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

/* No round button to keep clear of. */
@media (min-width: 1024px) {
  .toast-stack {
    bottom: var(--space-6);
  }
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active {
    transition: none;
  }
}
</style>
