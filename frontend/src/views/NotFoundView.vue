<script setup lang="ts">
import EmptyState from '@/components/ui/EmptyState.vue'
import { t } from '@/i18n'
</script>

<template>
  <div class="page">
    <h1 class="visually-hidden">{{ t('notFound.title') }}</h1>
    <EmptyState icon="search" :title="t('notFound.title')" :text="t('notFound.text')">
      <RouterLink class="btn btn-primary" to="/">{{ t('notFound.home') }}</RouterLink>
    </EmptyState>
  </div>
</template>
