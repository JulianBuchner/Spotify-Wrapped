<script setup lang="ts">
/** When which genre was on, its artists, and how much of the music has genres at all. */
import { computed, ref, watch } from 'vue'
import { query, useData } from '@/api/plays'
import HeatMap from '@/components/charts/HeatMap.vue'
import DataBox from '@/components/DataBox.vue'
import MeasureSelect from '@/components/MeasureSelect.vue'
import PlayFilterBar from '@/components/PlayFilterBar.vue'
import RankRow from '@/components/RankRow.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import { useIsDesktop } from '@/composables/useMediaQuery'
import { usePlayFilter } from '@/composables/usePlayFilter'
import { t } from '@/i18n'
import { formatClock, formatDate, formatNumber, formatPercent, formatTick } from '@/i18n/format'
import { bucketName, bucketTime, type Granularity } from '@/lib/buckets'
import { toDay } from '@/lib/days'
import { genreName } from '@/lib/genres'
import { amount, duration, hours, streams } from '@/lib/plays'
import type { GenreArtist, GenreOverTime, GenreSummary, Measure } from '@shared/types'

const filter = usePlayFilter('all', { measure: 'streams' })
const { params, granularity } = filter
const measure = computed<Measure>(() =>
  filter.values.measure === 'playtime' ? 'playtime' : 'streams',
)

/** Genres as Spotify names them, or the groups they belong to. */
type RowKind = 'genre' | 'group' | 'broad'
const kind = ref<RowKind>('genre')
const isGenre = computed(() => kind.value === 'genre')

const overTime = useData<GenreOverTime, { step: Granularity; unit: Measure; kind: RowKind }>(
  () =>
    query('/genres/over-time', {
      ...params.value,
      granularity: granularity.value,
      by: isGenre.value ? 'genre' : 'group',
      level: isGenre.value ? undefined : kind.value,
      top: 30,
      metric: measure.value,
    }),
  () => ({ step: granularity.value, unit: measure.value, kind: kind.value }),
)
const shown = overTime.shown
const rows = computed(() => overTime.data.value?.rows ?? [])
const nameOf = ({ key, label }: { key: string; label: string }) =>
  shown.value.kind === 'genre' ? label : genreName(key, shown.value.kind, label)
const names = computed(() => rows.value.map(nameOf))
const times = computed(() =>
  (overTime.data.value?.buckets ?? []).map((b) => bucketTime(b, shown.value.step)),
)
/** The year at its first step in a long time, else about ten dates. */
const columns = computed(() => {
  if (shown.value.step === 'month') {
    return times.value.map((time, i) => {
      const year = new Date(time).getFullYear()
      const before = i ? new Date(times.value[i - 1]!).getFullYear() : null
      return year === before ? '' : String(year)
    })
  }
  const every = Math.ceil(times.value.length / 10)
  return times.value.map((time, i) => (i % every ? '' : formatTick(time, 'day')))
})

/* The row is chosen by its key: it may stand elsewhere with other filters. */
const key = ref<string | null>(null)
const picked = computed({
  get: () => {
    const row = rows.value.findIndex((r) => r.key === key.value)
    return row < 0 ? null : row
  },
  set: (row) => (key.value = row === null ? null : rows.value[row]!.key),
})
watch(kind, () => (key.value = null))
const chosen = computed(() => (picked.value === null ? null : rows.value[picked.value]!))
const artists = useData<GenreArtist[], Measure>(
  () =>
    key.value === null
      ? null
      : query('/genres/artists', {
          ...params.value,
          ...(isGenre.value ? { genre: key.value } : { group: key.value, level: kind.value }),
          limit: 12,
          metric: measure.value,
        }),
  () => measure.value,
)
const byTime = computed(() => artists.shown.value === 'playtime')

const summary = useData<GenreSummary>(() => query('/genres/summary', params.value))
const covered = computed(() => summary.data.value?.coverage.share ?? 0)
/** So much that nobody needs to know what is missing. */
const isCovered = computed(() => covered.value >= 0.95)
const of = (count: number, total: number) =>
  t('genres.of', { count: formatNumber(count), total: formatNumber(total) })
const fetched = computed(() => {
  const at = summary.data.value?.lastFetchedAt
  return at ? `${formatDate(toDay(new Date(at)))}, ${formatClock(at)}` : t('genres.never')
})
const isDesktop = useIsDesktop()
</script>

<template>
  <div class="page genres">
    <PageHeader :title="t('nav.genres')" />
    <PlayFilterBar :filter="filter"
      ><MeasureSelect v-model="filter.values.measure"
    /></PlayFilterBar>

    <div class="box-grid">
      <DataBox
        class="span-all"
        :title="t('genres.frequency')"
        :subtitle="t(isGenre ? 'genres.frequencyHint' : 'genres.frequencyGroups')"
        :state="overTime"
        :empty="!rows.length"
      >
        <template #action>
          <SegmentedControl
            v-model="kind"
            size="sm"
            :label="t('genres.rows')"
            :options="[
              { value: 'genre', label: t('genres.genres') },
              { value: 'group', label: t('genres.groups') },
              { value: 'broad', label: t('genres.broad') },
            ]"
          />
        </template>
        <HeatMap
          v-model:picked="picked"
          hues
          pickable
          :title="t('genres.frequency')"
          :rows="names"
          :columns="columns"
          :values="overTime.data.value!.values"
          :cell-name="(row, column) => `${names[row]}, ${bucketName(times[column]!, shown.step)}`"
          :format="(value) => amount(value, shown.unit)"
          :row-height="isDesktop ? 24 : 44"
        />
      </DataBox>

      <DataBox
        v-if="chosen"
        class="span-all"
        :title="t('genres.artistsIn', { name: nameOf(chosen) })"
        :state="artists"
        :empty="!artists.data.value?.length"
        kind="rows"
      >
        <template #action>
          <button
            type="button"
            class="btn btn-icon btn-ghost"
            :aria-label="t('common.close')"
            :title="t('common.close')"
            @click="key = null"
          >
            <AppIcon name="close" />
          </button>
        </template>
        <ol class="artists">
          <li v-for="(artist, i) in artists.data.value!" :key="artist.artistName">
            <RankRow
              :rank="i + 1"
              :name="artist.artistName"
              :sub="artist.genres.join(', ') || t('genres.noGenres')"
              :value="byTime ? hours(artist.ms) : streams(artist.streams)"
              :note="byTime ? streams(artist.streams) : hours(artist.ms)"
            />
          </li>
        </ol>
      </DataBox>

      <template v-if="summary.data.value && isCovered">
        <p class="muted span-all">
          {{ t('genres.allCovered', { share: formatPercent(covered) }) }}
        </p>
      </template>
      <template v-else>
        <DataBox
          class="coverage"
          :title="t('genres.coverage')"
          :subtitle="t('genres.coverageHint')"
          :state="summary"
          kind="rows"
        >
          <dl class="pairs">
            <div>
              <dt>{{ t('genres.covered') }}</dt>
              <dd>{{ formatPercent(covered) }}</dd>
            </div>
            <div>
              <dt>{{ t('genres.artistsWith') }}</dt>
              <dd>
                {{ of(summary.data.value!.artistsWithGenres, summary.data.value!.artistsTotal) }}
              </dd>
            </div>
            <div>
              <dt>{{ t('genres.unresolved') }}</dt>
              <dd>
                {{ of(summary.data.value!.tracksUnresolved, summary.data.value!.tracksTotal) }}
              </dd>
            </div>
            <div>
              <dt>{{ t('genres.fetched') }}</dt>
              <dd>{{ fetched }}</dd>
            </div>
          </dl>
        </DataBox>
        <DataBox
          class="artists-box"
          :title="t('genres.withoutGenre')"
          :state="summary"
          :empty="!summary.data.value?.unmappedArtists.length"
          :empty-text="t('genres.none')"
          kind="rows"
        >
          <dl class="pairs">
            <div v-for="row in summary.data.value!.unmappedArtists" :key="row.artistName">
              <dt class="ellipsis">{{ row.artistName }}</dt>
              <dd class="tabular">{{ hours(row.ms) }}</dd>
            </div>
          </dl>
        </DataBox>
        <DataBox
          class="genres-box"
          :title="t('genres.withoutGroup')"
          :state="summary"
          :empty="!summary.data.value?.unmappedGenres.length"
          :empty-text="t('genres.none')"
          kind="rows"
        >
          <dl class="pairs">
            <div v-for="row in summary.data.value!.unmappedGenres" :key="row.genre">
              <dt class="ellipsis">{{ row.genre }}</dt>
              <dd class="tabular">{{ duration(row.ms) }}</dd>
            </div>
          </dl>
        </DataBox>
      </template>
    </div>
  </div>
</template>

<style scoped>
.genres {
  gap: var(--space-4);
}

/* More room means more columns of artists. */
.artists {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: 0 var(--space-7);
}

/*
 * The boxes at the end: the long list gets two columns. One below the other, then 3 and 2 + 1, then
 * 1 + 2 + 1, then 2 each.
 */
.coverage,
.artists-box,
.genres-box {
  grid-column: 1 / -1;
}

@media (min-width: 1360px) {
  .artists-box {
    grid-column: span 2;
  }

  .genres-box {
    grid-column: auto;
  }
}

@media (min-width: 2000px) {
  .coverage {
    grid-column: auto;
  }
}

@media (min-width: 3000px) {
  .coverage,
  .genres-box {
    grid-column: span 2;
  }
}
</style>
