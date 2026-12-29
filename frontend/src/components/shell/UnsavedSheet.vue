<script setup lang="ts">
/** The question of useUnsavedGuard; once in App.vue. */
import ConfirmSheet from '@/components/ui/ConfirmSheet.vue'
import { useUnsavedQuestion } from '@/composables/useUnsavedGuard'
import { t } from '@/i18n'

const { question, stay, discard } = useUnsavedQuestion()
</script>

<template>
  <ConfirmSheet
    :open="!!question"
    :title="t('unsaved.title')"
    :text="t('unsaved.text')"
    :confirm-label="t('unsaved.discard')"
    :cancel-label="t('unsaved.stay')"
    danger
    @close="stay"
    @confirm="discard"
  />
</template>
