<script setup lang="ts">
/** The settings every app has: theme, accent colour, language. In the page or in the dialog. */
import { computed } from 'vue'
import type { Locale } from '@shared/base'
import type { SegmentOption } from '@/components/ui/options'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import { t } from '@/i18n'
import { useSettingsStore, type ThemeChoice } from '@/stores/settings'
import AccentSetting from './AccentSetting.vue'
import SettingRow from './SettingRow.vue'

const settings = useSettingsStore()

const themes = computed<SegmentOption<ThemeChoice>[]>(() => [
  { value: 'light', label: t('theme.light'), icon: 'sun' },
  { value: 'dark', label: t('theme.dark'), icon: 'moon' },
  { value: 'system', label: t('theme.system'), icon: 'monitor' },
])

/** Every language in its own words, so it can be found again. */
const LANGUAGES: SegmentOption<Locale>[] = [
  { value: 'de', label: 'Deutsch' },
  { value: 'en', label: 'English' },
]
</script>

<template>
  <div class="app-settings">
    <SettingRow :label="t('settings.theme')" :hint="t('settings.thisDevice')">
      <SegmentedControl
        :model-value="settings.theme"
        :label="t('settings.theme')"
        :options="themes"
        @update:model-value="settings.setTheme"
      />
    </SettingRow>
    <AccentSetting />
    <SettingRow :label="t('settings.language')" :hint="t('settings.allDevices')">
      <SegmentedControl
        :model-value="settings.language"
        :label="t('settings.language')"
        :options="LANGUAGES"
        @update:model-value="settings.setLanguage"
      />
    </SettingRow>
  </div>
</template>

<style scoped>
.app-settings {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.app-settings :deep(.segmented > button) {
  padding: 0 var(--space-3);
}
</style>
