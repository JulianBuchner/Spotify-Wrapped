<script setup lang="ts">
/** Overview: key figures and a box for each topic. */
import { computed, onBeforeUnmount, ref } from 'vue'
import { api } from '@/api/client'
import { query, REFRESH_MS, useData } from '@/api/plays'
import BarChart from '@/components/charts/BarChart.vue'
import LineChart from '@/components/charts/LineChart.vue'
import DataBox from '@/components/DataBox.vue'
import MeasureSwitch from '@/components/MeasureSwitch.vue'
import PlayFilterBar from '@/components/PlayFilterBar.vue'
import RankRow from '@/components/RankRow.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import StatTile from '@/components/ui/StatTile.vue'
import { useAsync } from '@/composables/useAsync'
import { usePlayFilter } from '@/composables/usePlayFilter'
import { t } from '@/i18n'
import { formatNumber, weekdayNames } from '@/i18n/format'
import { bucketName, bucketTime, type Granularity } from '@/lib/buckets'
import { ago, chartAmount, chartAxis, duration, hours, streams, toChart } from '@/lib/plays'
import {
  TOP_KINDS,
  type BucketValue,
  type DiscoveryPoint,
  type ForgottenTrack,
  type Measure,
  type PlayPage,
  type StatsSummary,
  type TopKind,
  type TopRow,
} from '@shared/types'

const filter = usePlayFilter('thisWeek')
const { params, granularity } = filter

const summary = useData<StatsSummary>(() => query('/stats/summary', params.value))
const sum = summary.data
const count = (value: number | undefined) => (value === undefined ? '–' : formatNumber(value))
const DAY_MS = 86_400_000

const measure = ref<Measure>('streams')
const overTime = useData<BucketValue[], { step: Granularity; unit: Measure }>(
  () =>
    query('/stats/streams-over-time', {
      ...params.value,
      granularity: granularity.value,
      metric: measure.value,
    }),
  () => ({ step: granularity.value, unit: measure.value }),
)
const timeLine = computed(() => {
  const { step, unit } = overTime.shown.value
  return (overTime.data.value ?? []).map((b): [number, number] => [
    bucketTime(b.bucket, step),
    toChart(b.value, unit),
  ])
})
const perStep = computed(() => {
  const { step, unit } = overTime.shown.value
  return `${t(`measure.${unit}`)} ${t(`per.${step}`)}`
})

const clock = useData<{ hour: number; value: number }[]>(() =>
  query('/stats/listening-clock', params.value),
)
const weekdays = useData<{ weekday: number; value: number }[]>(() =>
  query('/stats/listening-by-weekday', params.value),
)
/** Monday first; 0 = Sunday in the answer. */
const perWeekday = computed(() => {
  const values = new Array<number>(7).fill(0)
  for (const { weekday, value } of weekdays.data.value ?? []) values[(weekday + 6) % 7] = value
  return values
})
const discovery = useData<DiscoveryPoint[], Granularity>(
  () => query('/stats/discovery', { ...params.value, granularity: granularity.value }),
  () => granularity.value,
)

const kind = ref<TopKind>('songs')
const top = useData<TopRow[], TopKind>(
  () =>
    query(`/top/${kind.value}`, {
      ...params.value,
      // A playlist among playlists says nothing.
      playlist: kind.value === 'playlists' ? undefined : params.value.playlist,
      ...{ limit: 10, total: 0 },
    }),
  () => kind.value,
)
const topRows = computed(() => {
  const rows = top.data.value ?? []
  const most = Math.max(1, ...rows.map((row) => row.streams))
  return rows.map((row) => {
    const playlist = row.playlistName ?? t('filter.unknownPlaylist')
    const [name, sub] = {
      songs: [row.trackName, row.artistName],
      artists: [row.artistName],
      albums: [row.albumName, row.artistName],
      playlists: [playlist],
    }[top.shown.value]
    return { ...row, name: name ?? '', sub, share: row.streams / most }
  })
})

const recent = useAsync(() => api.get<PlayPage>('/recently-played?limit=12'))
const recentState = {
  error: recent.error,
  ready: computed(() => recent.data.value !== null),
  // It loads every minute, that needs no sign.
  busy: ref(false),
  load: recent.run,
}
const timer = setInterval(() => {
  if (!document.hidden) void recent.run()
}, REFRESH_MS)
onBeforeUnmount(() => clearInterval(timer))

const forgotten = useData<ForgottenTrack[]>(() => query('/forgotten', { limit: 12 }))
</script>

<template>
  <div class="page overview">
    <PageHeader :title="t('nav.overview')" />
    <PlayFilterBar :filter="filter" />

    <div class="stat-grid">
      <StatTile
        :label="t('measure.streams')"
        :value="count(sum?.totalStreams)"
        :busy="summary.loading.value"
      />
      <StatTile
        :label="t('overview.time')"
        :value="sum ? hours(sum.totalPlaytimeMs) : '–'"
        :hint="
          sum && sum.totalPlaytimeMs >= DAY_MS
            ? t('overview.inDays', { count: formatNumber(sum.totalPlaytimeMs / DAY_MS, 1) })
            : undefined
        "
        :busy="summary.loading.value"
      />
      <StatTile
        :label="t('overview.perDay')"
        :value="sum ? duration(sum.avgPlaytimePerDayMs) : '–'"
        :hint="t('overview.average')"
        :busy="summary.loading.value"
      />
      <StatTile
        :label="t('overview.tracks')"
        :value="count(sum?.distinctTracks)"
        :hint="t('overview.different')"
        :busy="summary.loading.value"
      />
      <StatTile
        :label="t('overview.artists')"
        :value="count(sum?.distinctArtists)"
        :hint="t('overview.different')"
        :busy="summary.loading.value"
      />
      <StatTile
        :label="t('overview.albums')"
        :value="count(sum?.distinctAlbums)"
        :hint="t('overview.different')"
        :busy="summary.loading.value"
      />
    </div>

    <div class="box-grid">
      <DataBox
        class="over-time"
        :title="t('overview.overTime')"
        :subtitle="perStep"
        :state="overTime"
        :empty="!overTime.data.value?.length"
      >
        <template #action><MeasureSwitch v-model="measure" /></template>
        <LineChart
          :title="t('overview.overTime')"
          :lines="[{ name: t('overview.overTime'), points: timeLine }]"
          :format="(value) => chartAmount(value, overTime.shown.value.unit)"
          :axis-format="(value) => chartAxis(value, overTime.shown.value.unit)"
          :time-name="(time) => bucketName(time, overTime.shown.value.step)"
        />
      </DataBox>

      <DataBox
        :title="t('overview.clock')"
        :subtitle="t('overview.clockHint')"
        :state="clock"
        :empty="!clock.data.value?.length"
      >
        <BarChart
          :title="t('overview.clock')"
          :labels="clock.data.value!.map(({ hour }) => String(hour))"
          :long-labels="
            clock.data.value!.map(({ hour }) => t('time.clock', { from: hour, to: hour + 1 }))
          "
          :series="[
            { name: t('measure.streams'), values: clock.data.value!.map(({ value }) => value) },
          ]"
          :format="streams"
        />
      </DataBox>

      <DataBox
        :title="t('overview.weekday')"
        :subtitle="t('overview.weekdayHint')"
        :state="weekdays"
        :empty="!weekdays.data.value?.length"
      >
        <BarChart
          :title="t('overview.weekday')"
          :labels="weekdayNames()"
          :series="[{ name: t('measure.streams'), values: perWeekday }]"
          :format="streams"
        />
      </DataBox>

      <DataBox
        class="discovery"
        :title="t('overview.discovery')"
        :subtitle="t('overview.discoveryHint')"
        :state="discovery"
        :empty="!discovery.data.value?.length"
        :empty-text="t('overview.nothingNew')"
      >
        <LineChart
          :title="t('overview.discovery')"
          :lines="[
            {
              name: t('overview.discovery'),
              points: discovery.data.value!.map((b) => [
                bucketTime(b.bucket, discovery.shown.value),
                b.cumulative,
              ]),
            },
          ]"
          :time-name="(time) => bucketName(time, discovery.shown.value)"
        />
      </DataBox>

      <DataBox
        class="list-box"
        :title="t('overview.top')"
        :subtitle="t('overview.topHint')"
        :state="top"
        :empty="!topRows.length"
        kind="rows"
      >
        <template #action>
          <SegmentedControl
            v-model="kind"
            size="sm"
            :label="t('overview.top')"
            :options="TOP_KINDS.map((value) => ({ value, label: t(`top.${value}`) }))"
          />
        </template>
        <ol class="list list-divided">
          <li v-for="(row, i) in topRows" :key="i">
            <RankRow
              :rank="i + 1"
              :name="row.name"
              :sub="row.sub"
              :share="row.share"
              :value="formatNumber(row.streams)"
              :note="hours(row.playtimeMs)"
            />
          </li>
        </ol>
      </DataBox>

      <DataBox
        class="list-box"
        :title="t('nav.recent')"
        :state="recentState"
        :empty="!recent.data.value?.data.length"
        :empty-text="t('streams.noneYet')"
        kind="rows"
      >
        <template #action>
          <RouterLink to="/recent">{{ t('common.all') }}</RouterLink>
        </template>
        <ul class="list list-divided" role="list">
          <li v-for="play in recent.data.value!.data" :key="play.id">
            <RankRow
              :name="play.trackName"
              :sub="play.artistName"
              :value="ago(play.playedAt)"
              :note="play.playlistName ?? undefined"
              class="recent"
            />
          </li>
        </ul>
      </DataBox>

      <DataBox
        class="list-box"
        :title="t('overview.forgotten')"
        :subtitle="t('overview.forgottenHint')"
        :state="forgotten"
        :empty="!forgotten.data.value?.length"
        :empty-text="t('overview.nothingForgotten')"
        kind="rows"
      >
        <ul class="list list-divided" role="list">
          <li v-for="track in forgotten.data.value!" :key="track.spotifyUri">
            <RankRow
              :name="track.trackName"
              :sub="track.artistName"
              :value="streams(track.historicStreams)"
              :note="t('time.daysAgo.other', { count: track.daysSinceLast })"
            />
          </li>
        </ul>
      </DataBox>
    </div>
  </div>
</template>

<style scoped>
.overview {
  gap: var(--space-4);
}

/* When, not how much: less weight, and a long name of a playlist does not push the track away. */
.recent :deep(.values) {
  max-width: 45%;
}

.recent :deep(.values > *) {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}

.recent :deep(strong) {
  color: var(--text-2);
  font-weight: 500;
}

/* Seven boxes, every row full: 2 + 2 + 2 + 2, then 3 + 3 + 3, 4 + 4 and 6 + 6. */
@media (min-width: 720px) {
  .over-time {
    grid-column: span 2;
  }
}

@media (min-width: 1360px) and (max-width: 1999.98px) {
  .over-time {
    grid-column: 1 / -1;
  }
}

@media (min-width: 3000px) {
  .discovery,
  .list-box {
    grid-column: span 2;
  }
}

/* Six key figures: 3 + 3 until all of them fit into one row. */
@media (min-width: 720px) and (max-width: 1359.98px) {
  .stat-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
