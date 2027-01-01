<script setup lang="ts">
/** The Listening Cloud fills the window. No list beside it, that would be the page "Zuletzt gehört". */
import { computed, ref } from 'vue'
import { query, useData } from '@/api/plays'
import ListeningCloud from '@/components/ListeningCloud.vue'
import FirstArtistChip from '@/components/FirstArtistChip.vue'
import PlayFilterBar from '@/components/PlayFilterBar.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import AreaView from '@/components/ui/AreaView.vue'
import BusyArea from '@/components/ui/BusyArea.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LoadState from '@/components/ui/LoadState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import SearchField from '@/components/ui/SearchField.vue'
import { useDebounced } from '@/composables/useDebounced'
import { useIsTablet } from '@/composables/useMediaQuery'
import { usePlayFilter } from '@/composables/usePlayFilter'
import { t } from '@/i18n'
import { formatNumber } from '@/i18n/format'
import { streams } from '@/lib/plays'
import type { HistoryPoints } from '@shared/types'

const filter = usePlayFilter('thisWeek', { mark: '', first: '' })
const history = useData<HistoryPoints>(() => query('/history/points', filter.params.value))
const total = computed(() => history.data.value?.t.length ?? 0)

const mark = useDebounced(() => filter.values.mark, 150)
const marked = ref<number | null>(null)
const count = computed(() =>
  marked.value === null
    ? streams(total.value)
    : t('cloud.marked', { count: formatNumber(marked.value), total: formatNumber(total.value) }),
)

const isTablet = useIsTablet()
const cloud = ref<InstanceType<typeof ListeningCloud> | null>(null)
const zoomX = ref(0)
const zoomY = ref(0)
</script>

<template>
  <div class="page page-fill">
    <!-- On a phone the cloud needs the room, and the axes say the same. -->
    <PageHeader :title="t('nav.cloud')" :subtitle="isTablet ? t('cloud.hint') : undefined" />
    <PlayFilterBar :filter="filter">
      <SearchField
        v-model="filter.values.mark"
        :label="t('cloud.mark')"
        :placeholder="t('cloud.mark')"
      />
      <FirstArtistChip v-model="filter.values.first" :search="mark" />
    </PlayFilterBar>

    <LoadState
      :ready="history.ready.value"
      :error="history.error.value"
      :empty="!total"
      @retry="history.load()"
    >
      <template #loading><div class="skeleton waiting"></div></template>
      <template #empty>
        <EmptyState icon="bubbles" :title="t('filter.noHits')" :text="t('streams.none')">
          <button type="button" class="btn btn-primary" @click="filter.period.value = 'all'">
            {{ t('period.all') }}
          </button>
        </EmptyState>
      </template>

      <!-- Above the area and not on it, where it would hide the newest nights. -->
      <div class="tools">
        <span class="count muted small tabular" role="status">{{ count }}</span>
        <label :title="t('cloud.zoomDate')">
          <AppIcon name="arrows-x" :size="18" />
          <input
            v-model.number="zoomX"
            type="range"
            max="100"
            step="0.5"
            :aria-label="t('cloud.zoomDate')"
          />
        </label>
        <label :title="t('cloud.zoomTime')">
          <AppIcon name="arrows-y" :size="18" />
          <input
            v-model.number="zoomY"
            type="range"
            max="100"
            step="0.5"
            :aria-label="t('cloud.zoomTime')"
          />
        </label>
        <button
          type="button"
          class="btn btn-icon btn-ghost"
          :aria-label="t('area.fit')"
          :title="t('area.fit')"
          @click="cloud?.fit()"
        >
          <AppIcon name="fit" />
        </button>
      </div>
      <AreaView :area-label="t('nav.cloud')">
        <BusyArea class="fills" :busy="history.busy.value">
          <ListeningCloud
            ref="cloud"
            v-model:zoom-x="zoomX"
            v-model:zoom-y="zoomY"
            :points="history.data.value!"
            :mark="mark"
            :first-artist="filter.values.first === '1'"
            @marked="marked = $event"
          />
        </BusyArea>
      </AreaView>
    </LoadState>
  </div>
</template>

<style scoped>
.waiting {
  flex: 1;
  min-height: 320px;
  border-radius: var(--radius-lg);
}

.fills {
  height: 100%;
}

.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-4);
  margin: calc(-1 * var(--space-3)) 0;
}

.count {
  flex: 1 1 100%;
}

.tools label {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  min-height: var(--touch);
  color: var(--muted);
}

.tools input {
  flex: 1;
  min-width: 0;
  height: var(--touch);
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.tools .btn {
  margin-right: calc(-1 * var(--space-3));
}

@media (min-width: 640px) {
  .count {
    flex: 1;
  }

  .tools label {
    flex: 0 0 200px;
  }
}
</style>
