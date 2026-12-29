<script setup lang="ts">
/**
 * Text input with suggestions. Free text is always
 * allowed – suggestions never force a choice. No native <datalist> (unusable
 * on iOS/Android).
 *
 * - Suggestions come from `options` (static, filtered here: prefix matches
 *   first, then contains) or from `fetch` (server, debounced, already ranked).
 * - While typing, the best row is highlighted on its own: the exact match,
 *   else the only suggestion, else the first one when it starts with the
 *   typed text (whole label or a word). "An" + Enter → "Anna".
 * - ↑/↓ move, Enter picks the highlighted row (or commits the typed text
 *   when nothing is highlighted, e.g. after Esc closed the list), Esc closes,
 *   Tab leaves. Options react on pointerdown so the input does
 *   not lose focus before the pick.
 * - A "new" row is offered when nothing matches the typed text exactly
 *   (compared with `normalizeName`).
 * - `commit` fires when the user picks a row or presses Enter (and on comma
 *   with `commitOnComma`): `(text, option | null)`; option is null for new
 *   free text. ChipInput builds on this.
 *
 *   <Combobox v-model="brand" :options="brandOptions" />
 *   <Combobox v-model="name" :fetch="search" @commit="(t, o) => …" />
 */
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { normalizeName } from '@/lib/text'
import { debounce } from '@/lib/debounce'
import { t } from '@/i18n'
import type { ComboOption } from './combobox'

const props = withDefaults(
  defineProps<{
    modelValue: string
    /** Id of the <input>, for <label for>. Generated when missing. */
    id?: string
    placeholder?: string
    maxlength?: number
    disabled?: boolean
    /** Static options, filtered client-side. */
    options?: readonly ComboOption[]
    /** Server suggestions for the trimmed text (called debounced when ≥ minChars). */
    fetch?: (q: string, signal: AbortSignal) => Promise<ComboOption[]>
    minChars?: number
    /** Offer A "new" row when nothing matches exactly. */
    allowNew?: boolean
    /** Label of the "new" row. */
    newLabel?: string
    /** Normalised keys to hide (e.g. names already chosen as chips). */
    excludeKeys?: readonly string[]
    /** A comma commits the text before it (ChipInput). */
    commitOnComma?: boolean
    /** Open the full static list on focus/click even with an empty input. */
    openOnFocus?: boolean
    /** Max rows shown. */
    limit?: number
    autocapitalize?: 'off' | 'none' | 'on' | 'sentences' | 'words' | 'characters'
    inputmode?: 'text' | 'search' | 'numeric' | 'decimal'
    /** Extra class for the <input>. */
    inputClass?: string
    ariaLabel?: string
    invalid?: boolean
  }>(),
  {
    id: undefined,
    placeholder: undefined,
    maxlength: undefined,
    options: undefined,
    fetch: undefined,
    minChars: 1,
    allowNew: true,
    newLabel: undefined,
    excludeKeys: () => [],
    commitOnComma: false,
    openOnFocus: false,
    limit: 10,
    autocapitalize: 'sentences',
    inputmode: 'text',
    inputClass: '',
    ariaLabel: undefined,
    invalid: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  commit: [text: string, option: ComboOption | null]
  /** Backspace in an empty input (ChipInput removes the last chip). */
  'backspace-empty': []
  blur: [event: FocusEvent]
  focus: [event: FocusEvent]
}>()

const uid = useId()
const inputId = computed(() => props.id ?? `combo-${uid}`)
const listId = computed(() => `${inputId.value}-list`)

const inputEl = ref<HTMLInputElement | null>(null)
const open = ref(false)
/** Row chosen with ↑/↓; null = the automatic highlight (`autoIndex`). */
const userActive = ref<number | null>(null)
const remote = ref<ComboOption[]>([])
const loading = ref(false)

const text = computed(() => props.modelValue ?? '')
const trimmed = computed(() => text.value.trim())
const key = computed(() => normalizeName(trimmed.value))
const excluded = computed(() => new Set(props.excludeKeys))

/** The label (or one of its words) starts with the normalised key `k`. */
function startsWithKey(label: string, k: string): boolean {
  const ok = normalizeName(label)
  return ok.startsWith(k) || ok.split(' ').some((w) => w.startsWith(k))
}

function filterStatic(list: readonly ComboOption[]): ComboOption[] {
  const k = key.value
  if (!k) return [...list]
  const prefix: ComboOption[] = []
  const contains: ComboOption[] = []
  for (const o of list) {
    const ok = normalizeName(o.label)
    if (startsWithKey(o.label, k)) prefix.push(o)
    else if (ok.includes(k)) contains.push(o)
  }
  return [...prefix, ...contains]
}

const suggestions = computed<ComboOption[]>(() => {
  const base = props.fetch ? remote.value : filterStatic(props.options ?? [])
  return base.filter((o) => !excluded.value.has(normalizeName(o.label))).slice(0, props.limit)
})

const exactMatch = computed(() =>
  key.value ? (suggestions.value.find((o) => normalizeName(o.label) === key.value) ?? null) : null,
)

const showNew = computed(
  () => props.allowNew && !!trimmed.value && !exactMatch.value && !excluded.value.has(key.value),
)

/** Rendered rows: suggestions, then the optional "new" row (index = suggestions.length). */
const rowCount = computed(() => suggestions.value.length + (showNew.value ? 1 : 0))
const expanded = computed(() => open.value && rowCount.value > 0)

/** Row highlighted without arrow keys: exact match, else the only or a prefix-matching first suggestion. */
const autoIndex = computed(() => {
  const k = key.value
  const list = suggestions.value
  if (!k || !list.length) return -1
  if (exactMatch.value) return list.indexOf(exactMatch.value)
  const first = list[0]!
  if (startsWithKey(first.label, k)) return 0
  // Only one row (server results may still be those of the previous text: check it matches).
  if (list.length === 1 && normalizeName(first.label).includes(k)) return 0
  return -1
})

/** Highlighted row (aria-activedescendant, Enter); -1 = none. */
const active = computed(() => {
  if (!expanded.value) return -1
  const i = userActive.value ?? autoIndex.value
  return i < rowCount.value ? i : -1
})

let seq = 0
let controller: AbortController | null = null

async function load() {
  if (!props.fetch) return
  const q = trimmed.value
  if (q.length < props.minChars) {
    remote.value = []
    return
  }
  controller?.abort()
  controller = new AbortController()
  const mine = ++seq
  loading.value = true
  try {
    const result = await props.fetch(q, controller.signal)
    if (mine === seq) remote.value = result
  } catch (err) {
    if ((err as Error).name !== 'AbortError' && mine === seq) remote.value = []
  } finally {
    if (mine === seq) loading.value = false
  }
}

const loadDebounced = debounce(() => void load(), 150)
onBeforeUnmount(() => {
  loadDebounced.cancel()
  controller?.abort()
})

watch(trimmed, () => {
  userActive.value = null
  if (props.fetch) loadDebounced()
})

function onInput(event: Event) {
  let value = (event.target as HTMLInputElement).value
  if (props.commitOnComma && value.includes(',')) {
    const parts = value.split(',')
    const rest = parts.pop() ?? ''
    for (const part of parts) {
      if (part.trim()) emit('commit', part.trim(), findOption(part))
    }
    value = rest.trimStart()
  }
  emit('update:modelValue', value)
  // Decide on the typed value: `modelValue` only follows after the parent re-renders.
  open.value = value.trim().length >= props.minChars || props.openOnFocus
}

function findOption(raw: string): ComboOption | null {
  const k = normalizeName(raw)
  if (!k) return null
  const list = props.fetch ? remote.value : (props.options ?? [])
  return list.find((o) => normalizeName(o.label) === k) ?? null
}

function pick(index: number) {
  if (index < suggestions.value.length) {
    const option = suggestions.value[index]!
    emit('update:modelValue', option.label)
    emit('commit', option.label, option)
  } else if (showNew.value) {
    emit('commit', trimmed.value, null)
  }
  open.value = false
  userActive.value = null
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const wasExpanded = expanded.value
    open.value = true
    const n = rowCount.value
    if (!n) return
    const down = event.key === 'ArrowDown'
    if (!wasExpanded) {
      // Opening the list: start on the automatic highlight, else the first/last row.
      userActive.value = autoIndex.value >= 0 ? autoIndex.value : down ? 0 : n - 1
      return
    }
    const i = active.value
    userActive.value = down ? (i + 1) % n : i <= 0 ? n - 1 : i - 1
  } else if (event.key === 'Enter') {
    if (active.value >= 0) {
      event.preventDefault()
      pick(active.value)
    } else if (trimmed.value) {
      // Nothing highlighted: commit the typed text (an exact match keeps its record).
      event.preventDefault()
      emit('commit', trimmed.value, exactMatch.value ?? findOption(trimmed.value))
      open.value = false
    }
  } else if (event.key === 'Escape') {
    if (open.value) {
      event.preventDefault()
      event.stopPropagation()
      open.value = false
      userActive.value = null
    }
  } else if (event.key === 'Backspace' && !text.value) {
    emit('backspace-empty')
  } else if (event.key === 'Tab') {
    open.value = false
  }
}

function onFocus(event: FocusEvent) {
  emit('focus', event)
  if (props.openOnFocus || trimmed.value.length >= props.minChars) {
    open.value = true
    if (props.fetch && trimmed.value.length >= props.minChars) void load()
  }
}

function onBlur(event: FocusEvent) {
  open.value = false
  userActive.value = null
  emit('blur', event)
}

function onOptionPointerDown(event: PointerEvent, index: number) {
  // Keep focus in the input (blur would close the list before the click).
  event.preventDefault()
  pick(index)
}

function optionId(index: number): string {
  return `${listId.value}-${index}`
}

watch(active, async (i) => {
  if (i < 0) return
  await nextTick()
  document.getElementById(optionId(i))?.scrollIntoView({ block: 'nearest' })
})

// ---- placement --------------------------------------------------------------
// The list is teleported to <body> with `position: fixed` and docked to the
// input. Inside a sheet (overflow: auto) an absolutely positioned list was
// clipped and turned a short sheet into a second, tiny scroll area. It opens
// below the input, or above when there is clearly more room there, and its
// height never exceeds the visible viewport (on phones: above the keyboard).

const LIST_MAX = 264
const LIST_MIN = 140
const GAP = 4
const EDGE = 8

const listStyle = ref<Record<string, string>>({})

function place() {
  const el = inputEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const vv = window.visualViewport
  const viewTop = vv ? vv.offsetTop : 0
  const viewBottom = vv ? vv.offsetTop + vv.height : window.innerHeight
  const below = viewBottom - rect.bottom - GAP - EDGE
  const above = rect.top - viewTop - GAP - EDGE
  const openBelow = below >= LIST_MIN || below >= above
  const maxHeight = Math.max(96, Math.min(LIST_MAX, openBelow ? below : above))
  const style: Record<string, string> = {
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    maxHeight: `${maxHeight}px`,
  }
  if (openBelow) style.top = `${rect.bottom + GAP}px`
  else style.bottom = `${document.documentElement.clientHeight - rect.top + GAP}px`
  listStyle.value = style
}

let placing = false
function onViewportChange() {
  if (placing) return
  placing = true
  requestAnimationFrame(() => {
    placing = false
    if (expanded.value) place()
  })
}

function listen(on: boolean) {
  const vv = window.visualViewport
  if (on) {
    // capture: also scrolling of any ancestor (sheet body, page)
    window.addEventListener('scroll', onViewportChange, true)
    window.addEventListener('resize', onViewportChange)
    vv?.addEventListener('resize', onViewportChange)
    vv?.addEventListener('scroll', onViewportChange)
  } else {
    window.removeEventListener('scroll', onViewportChange, true)
    window.removeEventListener('resize', onViewportChange)
    vv?.removeEventListener('resize', onViewportChange)
    vv?.removeEventListener('scroll', onViewportChange)
  }
}

watch(expanded, (isOpen) => {
  listen(isOpen)
  if (isOpen) place()
})

// The input can move while the list is open (a chip added above it, a growing form).
watch([rowCount, () => props.modelValue], async () => {
  if (!expanded.value) return
  await nextTick()
  place()
})

onBeforeUnmount(() => listen(false))

defineExpose({
  focus: () => inputEl.value?.focus(),
  /** Closes the suggestion list. */
  close: () => {
    open.value = false
  },
})
</script>

<template>
  <div class="combobox">
    <input
      :id="inputId"
      ref="inputEl"
      :value="text"
      type="text"
      class="input"
      :class="inputClass"
      role="combobox"
      autocomplete="off"
      :autocapitalize="autocapitalize"
      :inputmode="inputmode"
      spellcheck="false"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :disabled="disabled"
      :aria-label="ariaLabel"
      :aria-invalid="invalid || undefined"
      aria-autocomplete="list"
      :aria-expanded="expanded"
      :aria-controls="listId"
      :aria-activedescendant="expanded && active >= 0 ? optionId(active) : undefined"
      @input="onInput"
      @keydown="onKeydown"
      @focus="onFocus"
      @blur="onBlur"
    />
    <Teleport to="body">
      <ul v-show="expanded" :id="listId" class="combobox-list" :style="listStyle" role="listbox">
        <li
          v-for="(option, i) in suggestions"
          :id="optionId(i)"
          :key="`${option.id ?? ''}:${option.label}`"
          role="option"
          class="combobox-option"
          :class="{ active: i === active }"
          :aria-selected="i === active"
          @pointerdown="onOptionPointerDown($event, i)"
        >
          <span class="combobox-label">{{ option.label }}</span>
          <span v-if="option.hint" class="combobox-hint">{{ option.hint }}</span>
        </li>
        <li
          v-if="showNew"
          :id="optionId(suggestions.length)"
          role="option"
          class="combobox-option combobox-new"
          :class="{ active: active === suggestions.length }"
          :aria-selected="active === suggestions.length"
          @pointerdown="onOptionPointerDown($event, suggestions.length)"
        >
          <span class="combobox-label">{{ newLabel ?? t('combobox.new', { text: trimmed }) }}</span>
        </li>
      </ul>
    </Teleport>
  </div>
</template>

<style scoped>
.combobox {
  position: relative;
  width: 100%;
}

/* Teleported to <body>, docked to the input by place(); above sheets (z-index 100). */
.combobox-list {
  position: fixed;
  z-index: var(--z-popover);
  max-height: 264px;
  overflow-y: auto;
  overscroll-behavior: contain;
  margin: 0;
  padding: 4px;
  list-style: none;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-pop);
}

.combobox-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: var(--touch);
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 16px;
  color: var(--text);
}

.combobox-option.active {
  background: var(--accent-soft);
  color: var(--text);
}

.combobox-label {
  min-width: 0;
  overflow-wrap: anywhere;
}

.combobox-hint {
  flex: none;
  font-size: 13px;
  color: var(--muted);
}

.combobox-new .combobox-label {
  font-weight: 600;
  color: var(--accent-ink);
}

@media (hover: hover) {
  .combobox-option:hover {
    background: var(--hover);
  }
  .combobox-option.active:hover {
    background: var(--accent-soft);
  }
}
</style>
