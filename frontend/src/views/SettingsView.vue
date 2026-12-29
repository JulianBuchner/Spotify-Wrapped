<script setup lang="ts">
/** Settings page of a sidebar app: narrow and centred. Own settings of the app get their own box. */
import AppSettings from '@/components/settings/AppSettings.vue'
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
  </div>
</template>
