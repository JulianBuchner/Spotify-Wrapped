<script setup lang="ts">
/**
 * The way back to the hub, mandatory in every app. A plain link, because the hub lives at the root of
 * the server, outside the app. Asks first when a form has unsaved input.
 */
import { leaveApp } from '@/composables/useUnsavedGuard'

function onClick(e: MouseEvent) {
  // Modified clicks open the hub in a new tab as usual.
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
  e.preventDefault()
  leaveApp(() => window.location.assign('/'))
}
</script>

<template>
  <a href="/" @click="onClick"><slot /></a>
</template>
