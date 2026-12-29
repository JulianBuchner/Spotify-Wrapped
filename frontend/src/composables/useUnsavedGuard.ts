/**
 * Asks before unsaved input is lost: by a link, the back button, the hub link and (with the browser's
 * own dialog) by closing the tab. Several forms can be open, like a sheet on top of a page.
 *
 *   useUnsavedGuard(() => !same(form, initial))     in the page with the form
 *   <UnsavedSheet />                                once, in App.vue
 *
 * A form in a sheet uses FormSheet.vue, which brings this along.
 *
 * The navigation is refused first and repeated after "Verwerfen": a sheet has its own history entry
 * (router/overlays.ts), and a pending step back would already have left the entry of the form.
 */
import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { isRedirectingToLogin } from '@/api/client'
import { closeOverlays, screenPosition } from '@/router/overlays'

interface Guard {
  dirty: () => boolean
  /** The person said "Verwerfen". */
  discarded: boolean
}

/** The forms that are open now. */
const guards = new Set<Guard>()
/** The open question: whose input would be lost, and what "Verwerfen" does. */
const question = shallowRef<{ of: Guard[]; go: () => void } | null>(null)

const mustAsk = (of: Iterable<Guard> = guards) =>
  !isRedirectingToLogin() && [...of].some((guard) => !guard.discarded && guard.dirty())

/** For everything that leaves the page: open sheets close before `go` runs. */
function askForPage(go: () => void): void {
  question.value = { of: [...guards], go: () => void closeOverlays().then(go) }
}

/** For links out of the app: runs `go`, after the question if there is unsaved input. */
export function leaveApp(go: () => void): void {
  if (mustAsk()) askForPage(go)
  else go()
}

/** State for UnsavedSheet.vue. */
export function useUnsavedQuestion() {
  return {
    question,
    stay: () => (question.value = null),
    discard() {
      const { of, go } = question.value!
      question.value = null
      for (const guard of of) guard.discarded = true
      go()
    },
  }
}

/** Resolves once the browser is back on the entry of the form, at most after a second. */
async function backOnEntry(own: number): Promise<void> {
  const start = performance.now()
  while (screenPosition() !== own && performance.now() - start < 1000) {
    await new Promise((resolve) => setTimeout(resolve, 16))
  }
}

/** `isOpen` is for a form that is not always there. */
export function useUnsavedGuard(dirty: () => boolean, isOpen: () => boolean = () => true) {
  const router = useRouter()
  const guard: Guard = { dirty, discarded: false }
  let own = 0

  function onBeforeUnload(e: BeforeUnloadEvent) {
    if (mustAsk([guard])) e.preventDefault()
  }

  function close() {
    guards.delete(guard)
    window.removeEventListener('beforeunload', onBeforeUnload)
  }

  onMounted(() => {
    watch(
      isOpen,
      (open) => {
        if (!open) return close()
        guard.discarded = false
        own = screenPosition()
        guards.add(guard)
        window.addEventListener('beforeunload', onBeforeUnload)
      },
      { immediate: true },
    )
  })
  onBeforeUnmount(close)

  onBeforeRouteLeave((to) => {
    if (!guards.has(guard) || !mustAsk()) return true
    // After a step back or forward the browser already shows the other entry.
    const steps = screenPosition() - own
    void backOnEntry(own).then(() =>
      askForPage(() => (steps ? router.go(steps) : void router.push(to.fullPath))),
    )
    return false
  })

  return {
    /** For closing only this form: runs `go`, after the question if it has unsaved input. */
    leave(go: () => void) {
      if (mustAsk([guard])) question.value = { of: [guard], go }
      else go()
    },
  }
}
