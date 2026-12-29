<script setup lang="ts">
/**
 * Box whose content is loaded (`useData`): placeholder at first and when new values take a moment, error
 * with retry, and one sentence when there is nothing.
 *
 *   <DataBox :title="…" :state="clock" :empty="!clock.data.value?.length">…</DataBox>
 */
import type { DataState } from '@/api/plays'
import BoxCard from '@/components/ui/BoxCard.vue'
import LoadState from '@/components/ui/LoadState.vue'
import SkeletonBlock from '@/components/ui/SkeletonBlock.vue'
import { t } from '@/i18n'

withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    state: DataState
    empty?: boolean
    emptyText?: string
    /** Shape of the placeholder. */
    kind?: 'chart' | 'rows'
  }>(),
  { subtitle: undefined, emptyText: undefined, kind: 'chart' },
)
</script>

<template>
  <BoxCard
    :title="title"
    :subtitle="subtitle"
    :busy="state.busy.value"
    :busy-kind="kind === 'rows' ? 'rows' : 'block'"
  >
    <template v-if="$slots.action" #action><slot name="action" /></template>
    <LoadState
      :ready="state.ready.value"
      :error="state.error.value"
      :empty="empty"
      @retry="state.load()"
    >
      <template #loading><SkeletonBlock :kind="kind" :count="8" /></template>
      <template #empty>
        <p class="muted">{{ emptyText ?? t('streams.none') }}</p>
      </template>
      <slot />
    </LoadState>
  </BoxCard>
</template>
