/**
 * Gives an overlay (sheet, drawer) its own history entry while it is open,
 * so the browser / OS back gesture closes it instead of leaving the screen
 * (src/router/overlays.ts).
 *
 *   useOverlayEntry(() => props.open, () => emit('close'))
 *
 * `close` runs on the back gesture; closing by UI (the getter turning false)
 * or unmounting while open pops the entry again. When the getter stays true after the back gesture (a
 * form with unsaved input asks first), the overlay gets a new entry, below what opened meanwhile.
 */
import { nextTick, onBeforeUnmount, watch } from 'vue'
import { openOverlay, overlayCount } from '@/router/overlays'

export function useOverlayEntry(isOpen: () => boolean, close: () => void): void {
  let release: (() => void) | null = null
  let mounted = true

  function register(depth: number) {
    release = openOverlay(() => {
      // The entry is gone already; just close.
      release = null
      close()
      void nextTick(() => {
        if (mounted && isOpen() && !release) register(depth)
      })
    }, depth)
  }

  function closed() {
    release?.()
    release = null
  }

  watch(
    isOpen,
    (open) => {
      if (open && !release) {
        register(overlayCount())
      } else if (!open) {
        closed()
      }
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    mounted = false
    closed()
  })
}
