<script setup lang="ts">
/**
 * "So funktioniert's": the state of the recording, and the rules and limits behind the numbers of the
 * app. What stands where and where the values come from: src/lib/info.ts. A subpage of the settings.
 */
import { computed, onBeforeUnmount } from 'vue'
import { api } from '@/api/client'
import { query, REFRESH_MS, useData } from '@/api/plays'
import BoxCard from '@/components/ui/BoxCard.vue'
import LoadState from '@/components/ui/LoadState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatTile from '@/components/ui/StatTile.vue'
import { useAsync } from '@/composables/useAsync'
import { t, tn } from '@/i18n'
import { formatDate } from '@/i18n/format'
import { daysBetween, toDay } from '@/lib/days'
import { ruleValues, TOPICS } from '@/lib/info'
import { ago, streams } from '@/lib/plays'
import type { AppInfo, GenreSummary } from '@shared/types'

const info = useAsync(() => api.get<{ data: AppInfo }>('/info').then(({ data }) => data))
// The state is live, so it loads again without a sign.
const timer = setInterval(() => {
  if (!document.hidden) void info.run()
}, REFRESH_MS)
onBeforeUnmount(() => clearInterval(timer))

/** Of its own, because it takes longer. The backend keeps this answer ready. */
const genres = useData<GenreSummary>(() => query('/genres/summary', { range: 'all_time' }))

const dayOf = (iso: string) => toDay(new Date(iso))

const tiles = computed(() => {
  const { status } = info.data.value!
  const { lastPollAt, lastPlay, recovered, login } = status
  // Without an answer of the server nobody knows whether it still records.
  const lost = info.error.value
  const ends = login.expiresAt && dayOf(login.expiresAt)
  return [
    {
      label: t('info.recording'),
      value: lost ? '–' : t(status.recording ? 'info.running' : 'info.stopped'),
      hint:
        lost ??
        (lastPollAt ? t('info.lastPoll', { time: ago(lastPollAt) }) : t('info.neverPolled')),
      isBad: !lost && !status.recording,
    },
    {
      label: t('info.lastPlay'),
      value: lastPlay ? ago(lastPlay.playedAt) : '–',
      hint: lastPlay ? `${lastPlay.trackName}, ${lastPlay.artistName}` : t('streams.noneYet'),
    },
    login.loginExpired
      ? {
          label: t('info.login'),
          value: t('info.loginExpired'),
          hint: login.since ? t('info.loginSince', { date: formatDate(dayOf(login.since)) }) : '',
          isBad: true,
        }
      : {
          label: t('info.login'),
          value: ends ? formatDate(ends) : '–',
          hint: ends
            ? t('info.loginLeft', { days: tn('time.days', daysBetween(toDay(new Date()), ends)) })
            : t('info.loginUnknown'),
        },
    {
      label: t('info.recovered'),
      value: recovered ? streams(recovered.plays) : '–',
      hint: recovered
        ? t('info.recoveredOn', { date: formatDate(recovered.day) })
        : t('info.neverRecovered'),
    },
  ]
})

const boxes = computed(() => {
  const values = ruleValues(info.data.value!, genres.data.value?.coverage.share ?? null)
  return TOPICS.map(({ title, rules }) => ({
    key: title,
    title: t(title),
    rules: rules.map((id) => ({
      id,
      name: t(`rule.${id}.name`),
      value: t(`rule.${id}.value`, values),
      text: t(`rule.${id}.text`, values),
    })),
  }))
})
</script>

<template>
  <div class="page">
    <PageHeader :title="t('info.title')" />
    <LoadState :ready="!!info.data.value" :error="info.error.value" @retry="info.run()">
      <div class="stat-grid">
        <StatTile
          v-for="tile in tiles"
          :key="tile.label"
          :class="{ 'is-bad': tile.isBad }"
          :label="tile.label"
          :value="tile.value"
          :hint="tile.hint"
        />
      </div>
      <div class="box-grid">
        <BoxCard
          v-for="box in boxes"
          :key="box.key"
          :title="box.title"
          :class="{
            'span-2-of-3': box.key === 'info.terms',
            'is-wide': box.rules.length > 5 || box.key === 'info.sources',
          }"
        >
          <dl class="rules">
            <div v-for="rule in box.rules" :key="rule.id">
              <dt>{{ rule.name }}</dt>
              <dd class="value">{{ rule.value }}</dd>
              <dd class="muted small text">{{ rule.text }}</dd>
            </div>
          </dl>
        </BoxCard>
      </div>
    </LoadState>
  </div>
</template>

<style scoped>
.is-bad :deep(.num) {
  color: var(--danger-ink);
}

/* Like `.pairs`, with a sentence below each pair. A box over two columns has two of them, too. */
.rules {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(320px, 40%)), 1fr));
  gap: 0 var(--space-7);
  margin: 0;
  overflow: clip;
}

.rules > div {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-content: start;
  gap: 2px var(--space-4);
  padding: 11px 0;
  /* Lines only between rows: those of the first row lie outside and are clipped. */
  margin-top: -1px;
  border-top: 1px solid var(--divider);
}

.rules dt {
  font-weight: 500;
}

.rules dd {
  margin: 0;
}

.value {
  text-align: right;
}

.text {
  grid-column: 1 / -1;
  max-width: 80ch;
}

/* Six columns: two rows of boxes, each with two wide ones at its ends. Stronger than `.span-2-of-3`. */
@media (min-width: 3000px) {
  .page:not(.page-centred) .box-grid > .is-wide {
    grid-column: span 2;
  }
}
</style>
