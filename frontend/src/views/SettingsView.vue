<script setup lang="ts">
/** Settings page of a sidebar app: narrow and centred. Own settings of the app get their own box. */
import AppSettings from '@/components/settings/AppSettings.vue'
import SettingRow from '@/components/settings/SettingRow.vue'
import BoxCard from '@/components/ui/BoxCard.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { t } from '@/i18n'
</script>

<template>
  <div class="page page-narrow">
    <PageHeader :title="t('settings.title')" />
    <BoxCard :title="t('settings.appearance')">
      <AppSettings />
    </BoxCard>
    <BoxCard :title="t('info.about')">
      <SettingRow :label="t('info.title')" :hint="t('info.aboutHint')">
        <RouterLink class="btn btn-secondary" to="/einstellungen/info">
          {{ t('info.open') }}
        </RouterLink>
      </SettingRow>
    </BoxCard>
  </div>
</template>
