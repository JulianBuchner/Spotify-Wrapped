<script setup lang="ts">
/** How the taste changed: genres over time, and what came and stayed. */
import { computed, ref } from 'vue'
import { query, useData } from '@/api/plays'
import AreaChart from '@/components/charts/AreaChart.vue'
import BarChart from '@/components/charts/BarChart.vue'
import LineChart from '@/components/charts/LineChart.vue'
import DataBox from '@/components/DataBox.vue'
import MeasureSelect from '@/components/MeasureSelect.vue'
import PlayFilterBar from '@/components/PlayFilterBar.vue'
import RankRow from '@/components/RankRow.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import StatTile from '@/components/ui/StatTile.vue'
import WeekHourBox from '@/components/WeekHourBox.vue'
import { usePlayFilter } from '@/composables/usePlayFilter'
import { t, tn } from '@/i18n'
import { formatDate, formatMonth, formatNumber, formatPercent } from '@/i18n/format'
import { bucketName, bucketTime, type Granularity } from '@/lib/buckets'
import { dayTime } from '@/lib/days'
import { genreAreas, genreName } from '@/lib/genres'
import { hours, streams } from '@/lib/plays'
import type {
  Earworm,
  ExploreObsessYear,
  GenreEra,
  GenreLevel,
  GenreOverTime,
  GenreSummary,
  Highlights,
  Measure,
  SkipRateYear,
  StatsSummary,
  TopRow,
} from '@shared/types'

const filter = usePlayFilter('all', { measure: 'playtime' })
const { params, granularity } = filter
const measure = computed<Measure>(() =>
  filter.values.measure === 'streams' ? 'streams' : 'playtime',
)

/* ---- Key figures ------------------------------------------------------------------------ */

const topSong = useData<TopRow[]>(() =>
  query('/top/songs', { ...params.value, limit: 1, total: 0, sort: 'streams' }),
)
const earworms = useData<Earworm[]>(() => query('/record/earworms', { ...params.value, limit: 6 }))
const highlights = useData<Highlights>(() => query('/record/highlights', params.value))
const skipRates = useData<SkipRateYear[]>(() => query('/record/skip-rate-by-year', params.value))

const song = computed(() => topSong.data.value?.[0])
const worm = computed(() => earworms.data.value?.[0])
const streak = computed(() => highlights.data.value?.longestStreak)

/** First and last whole year. The current one is not over, and some have hardly any plays. */
const MIN_PLAYS = 500
const skipped = computed(() => {
  const rows = (skipRates.data.value ?? []).filter(({ plays }) => plays >= MIN_PLAYS)
  const whole = rows.filter(({ year }) => year !== new Date().getFullYear())
  const years = whole.length ? whole : rows
  const [first, last] = [years[0], years.at(-1)]
  if (!first || !last) return { value: '–', hint: t('eras.tooFew') }
  const rate = (row: SkipRateYear) => formatPercent(row.skipRate, 1)
  if (first === last) return { value: rate(first), hint: String(first.year) }
  return {
    value: `${rate(first)} → ${rate(last)}`,
    hint: t('eras.skippedYears', { from: first.year, to: last.year }),
  }
})

/* ---- Genres ------------------------------------------------------------------------------- */

const level = ref<GenreLevel>('group')
const overTime = useData<GenreOverTime, { step: Granularity; level: GenreLevel }>(
  () =>
    query('/genres/over-time', {
      ...params.value,
      granularity: granularity.value,
      by: 'group',
      level: level.value,
      top: 30,
      metric: measure.value,
    }),
  () => ({ step: granularity.value, level: level.value }),
)
const step = computed(() => overTime.shown.value.step)
const eras = useData<{ eras: GenreEra[] }, GenreLevel>(
  () => query('/genres/eras', { ...params.value, metric: measure.value, level: level.value }),
  () => level.value,
)
const coverage = useData<GenreSummary>(() => query('/genres/summary', params.value))
const share = computed(() => coverage.data.value?.coverage.share)

const times = computed(() =>
  (overTime.data.value?.buckets ?? []).map((b) => bucketTime(b, step.value)),
)
const sections = computed(() => {
  const list = (eras.data.value?.eras ?? []).map(({ group, label, start, end }) => ({
    from: dayTime(`${start}-01-01`),
    label: genreName(group, eras.shown.value, label),
    note: start === end ? String(start) : `${start}–${end}`,
  }))
  // A short time lies within a single one, which says nothing.
  return list.length > 1 ? list : []
})
/** Evens out months over years, but not the days of a week. */
const smooth = computed(() => (step.value === 'day' ? 0 : 2))

/* ---- Artists -------------------------------------------------------------------------------- */

const explore = useData<ExploreObsessYear[]>(() =>
  query('/record/explore-obsess', { ...params.value, metric: measure.value }),
)
const exploreLines = computed(() => {
  const rows = explore.data.value ?? []
  const line = (name: string, value: (row: ExploreObsessYear) => number) => ({
    name,
    points: rows.map((row): [number, number] => [dayTime(`${row.year}-01-01`), value(row)]),
  })
  return [
    line(t('eras.newArtists'), (row) => row.newArtistShare),
    line(t('eras.top10'), (row) => row.top10Share),
  ]
})
const yearOf = (time: number) => String(new Date(time).getFullYear())

const artists = useData<TopRow[]>(() =>
  query('/top/artists', { ...params.value, limit: 8, total: 0, sort: 'playtime' }),
)
const summary = useData<StatsSummary>(() => query('/stats/summary', params.value))
</script>

<template>
  <div class="page eras">
    <PageHeader :title="t('nav.eras')" />
    <PlayFilterBar :filter="filter"
      ><MeasureSelect v-model="filter.values.measure"
    /></PlayFilterBar>

    <div class="stat-grid">
      <StatTile
        :label="t('eras.mostPlayed')"
        :value="song ? streams(song.streams) : '–'"
        :hint="song && `${song.trackName}, ${song.artistName}`"
        :busy="topSong.loading.value"
      />
      <StatTile
        :label="t('eras.earworm')"
        :value="worm ? streams(worm.plays) : '–'"
        :hint="
          worm &&
          t('eras.earwormHint', {
            track: worm.trackName,
            artist: worm.artistName,
            month: formatMonth(worm.weekStart.slice(0, 7), true),
          })
        "
        :busy="earworms.loading.value"
      />
      <StatTile
        :label="t('eras.streak')"
        :value="streak ? tn('time.days', streak.days) : '–'"
        :hint="
          streak
            ? t('time.fromTo', { from: formatDate(streak.from), to: formatDate(streak.to) })
            : undefined
        "
        :busy="highlights.loading.value"
      />
      <StatTile
        :label="t('eras.skipped')"
        :value="skipRates.data.value ? skipped.value : '–'"
        :hint="skipRates.data.value ? skipped.hint : undefined"
        :busy="skipRates.loading.value"
      />
    </div>

    <div class="box-grid">
      <DataBox
        class="span-all"
        :title="t('eras.shares')"
        :subtitle="
          share === undefined ? undefined : t('eras.sharesHint', { share: formatPercent(share) })
        "
        :state="overTime"
        :empty="!times.length"
      >
        <template #action>
          <SegmentedControl
            v-model="level"
            size="sm"
            :label="t('eras.level')"
            :options="[
              { value: 'group', label: t('eras.groups') },
              { value: 'broad', label: t('eras.broad') },
            ]"
          />
        </template>
        <AreaChart
          :title="t('eras.shares')"
          :times="times"
          :series="genreAreas(overTime.data.value!, overTime.shown.value.level)"
          :sections="sections"
          :height="380"
          :smooth="smooth"
          :time-name="(time) => bucketName(time, step)"
        />
      </DataBox>

      <DataBox
        class="wide-in-threes"
        :title="t('eras.explore')"
        :subtitle="t('eras.exploreHint')"
        :state="explore"
        :empty="!explore.data.value?.length"
      >
        <!-- A single year is no development. -->
        <dl v-if="explore.data.value!.length === 1" class="pairs">
          <div v-for="{ name, points } in exploreLines" :key="name">
            <dt>{{ name }}</dt>
            <dd>{{ formatPercent(points[0]![1]) }}</dd>
          </div>
        </dl>
        <LineChart
          v-else
          :title="t('eras.explore')"
          :lines="exploreLines"
          :max="1"
          :format="formatPercent"
          :time-name="yearOf"
        />
      </DataBox>

      <DataBox
        :title="t('eras.artists')"
        :subtitle="
          summary.data.value
            ? t('eras.artistsHint', { count: formatNumber(summary.data.value.distinctArtists) })
            : undefined
        "
        :state="artists"
        :empty="!artists.data.value?.length"
      >
        <BarChart
          kind="rows"
          :title="t('eras.artists')"
          :labels="artists.data.value!.map((row) => row.artistName!)"
          :series="[
            {
              name: t('overview.time'),
              values: artists.data.value!.map((row) => row.playtimeMs),
            },
          ]"
          :format="hours"
        />
      </DataBox>

      <DataBox
        :title="t('eras.earworms')"
        :subtitle="t('eras.earwormsHint')"
        :state="earworms"
        :empty="!earworms.data.value?.length"
        kind="rows"
      >
        <ol class="list list-divided">
          <li v-for="(row, i) in earworms.data.value!" :key="row.spotifyUri">
            <RankRow
              :rank="i + 1"
              :name="row.trackName"
              :sub="row.artistName"
              :value="streams(row.plays)"
              :note="t('time.weekOf', { date: formatDate(row.weekStart) })"
            />
          </li>
        </ol>
      </DataBox>

      <WeekHourBox class="wide-in-threes" :params="params" />
    </div>
  </div>
</template>

<style scoped>
.eras {
  gap: var(--space-4);
}

/* Four boxes below the genres: 2 + 2, 2 + 1 and 1 + 2 in three columns, four, or 2 + 1 + 1 + 2 in six. */
@media (min-width: 1360px) and (max-width: 1999.98px), (min-width: 3000px) {
  .wide-in-threes {
    grid-column: span 2;
  }
}

/* Four key figures with long explanations. */
@media (min-width: 720px) and (max-width: 1359.98px) {
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
