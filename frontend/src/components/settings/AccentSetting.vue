<script setup lang="ts">
/**
 * Accent colour: colour wheel and hex field. The change shows at once and is stored for all devices.
 * The field keeps the chosen value even where a theme has to shift it.
 */
import { computed, ref, watch } from 'vue'
import { parseHexColor } from '@shared/color'
import BaseSheet from '@/components/ui/BaseSheet.vue'
import ColorWheel from '@/components/ui/ColorWheel.vue'
import { t } from '@/i18n'
import { shownAccent, standardAccent } from '@/lib/accent'
import { useSettingsStore } from '@/stores/settings'
import SettingRow from './SettingRow.vue'

const settings = useSettingsStore()
const open = ref(false)

const value = computed(() => settings.accent ?? standardAccent(settings.effectiveTheme))

/* ---- Hex field ---- */

const text = ref('')
const invalid = ref(false)

/** Follows the wheel, but not the own typing. */
watch(
  value,
  (hex) => {
    if (parseHexColor(text.value) !== hex) text.value = hex.toUpperCase()
    invalid.value = false
  },
  { immediate: true },
)

function onInput() {
  const hex = parseHexColor(text.value)
  // Three digits are a colour too, but mostly half of a longer one: they count on leaving the field.
  if (hex && text.value.trim().replace('#', '').length === 6) settings.setAccent(hex)
  if (hex) invalid.value = false
}

function onCommit() {
  const hex = parseHexColor(text.value)
  invalid.value = !hex
  if (!hex) return
  if (hex !== value.value) settings.setAccent(hex)
  text.value = hex.toUpperCase()
}

function close() {
  open.value = false
  text.value = value.value.toUpperCase()
  invalid.value = false
}

const note = computed(() => {
  if (invalid.value) return t('accent.invalid')
  if (!settings.accent) return t('accent.standard')
  const theme = settings.effectiveTheme
  const shown = shownAccent(settings.accent, theme)
  if (shown === settings.accent) return t('accent.exact')
  const key = theme === 'dark' ? 'accent.lighter' : 'accent.darker'
  return t(key, { hex: shown.toUpperCase() })
})
</script>

<template>
  <SettingRow :label="t('accent.title')" :hint="t('settings.allDevices')">
    <button type="button" class="btn" :aria-label="t('accent.change')" @click="open = true">
      <span class="swatch swatch-sm" aria-hidden="true"></span>
      <span class="tabular">{{ settings.accent?.toUpperCase() ?? t('accent.default') }}</span>
    </button>
  </SettingRow>

  <BaseSheet :open="open" :title="t('accent.title')" @close="close">
    <div class="wheel-area">
      <ColorWheel :hex="value" @pick="settings.setAccent" />
    </div>
    <div class="value-row">
      <span class="swatch" aria-hidden="true"></span>
      <div class="field">
        <label class="label" for="accent-hex">{{ t('accent.hex') }}</label>
        <input
          id="accent-hex"
          v-model="text"
          class="input tabular"
          type="text"
          maxlength="9"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          :aria-invalid="invalid"
          aria-describedby="accent-note"
          @input="onInput"
          @change="onCommit"
          @keydown.enter="onCommit"
        />
      </div>
    </div>
    <p id="accent-note" class="small note" :class="invalid ? 'field-error' : 'muted'" role="status">
      {{ note }}
    </p>
    <template #footer>
      <button
        type="button"
        class="btn"
        :disabled="!settings.accent"
        @click="settings.setAccent(null)"
      >
        {{ t('accent.default') }}
      </button>
      <button type="button" class="btn btn-primary" @click="close">{{ t('common.done') }}</button>
    </template>
  </BaseSheet>
</template>

<style scoped>
.wheel-area {
  flex: none;
  height: min(44dvh, 360px);
}

.value-row {
  display: flex;
  align-items: flex-end;
  gap: var(--space-3);
}

.field {
  flex: 1;
}

.swatch {
  flex: none;
  width: var(--touch);
  height: var(--touch);
  border-radius: 50%;
  background: var(--accent);
  box-shadow: inset 0 0 0 1px var(--dot-ring);
}

.swatch-sm {
  width: 20px;
  height: 20px;
}

/* Room for two lines: the wheel must not move while a finger is on it. */
.note {
  min-height: 2.9em;
  margin-top: calc(-1 * var(--space-2));
}
</style>
