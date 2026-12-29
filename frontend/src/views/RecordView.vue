<script setup lang="ts">
/** The history as a record, and what stands out in it. Colours are the top 10 artists on all charts. */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { query, useData } from '@/api/plays'
import { REST, seriesVar } from '@/charts/series'
import BarChart, { type Series } from '@/components/charts/BarChart.vue'
import LineChart from '@/components/charts/LineChart.vue'
import TimeTiles from '@/components/charts/TimeTiles.vue'
import DataBox from '@/components/DataBox.vue'
import MeasureSelect from '@/components/MeasureSelect.vue'
import PlayFilterBar from '@/components/PlayFilterBar.vue'
import RecordDisc from '@/components/RecordDisc.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatTile from '@/components/ui/StatTile.vue'
import WeekHourBox from '@/components/WeekHourBox.vue'
import { usePlayFilter } from '@/composables/usePlayFilter'
import { t, tn } from '@/i18n'
import { formatDate, formatPercent, formatTick } from '@/i18n/format'
import { bucketName, bucketTime, type Granularity } from '@/lib/buckets'
import { toDay } from '@/lib/days'
import { amount, chartAmount, chartAxis, duration, streams, toChart } from '@/lib/plays'
import type {
  ArtistSeries,
  Highlights,
  HistoryPoints,
  Measure,
  WearOut,
  YearTopArtist,
} from '@shared/types'

const filter = usePlayFilter('all', { measure: 'playtime' })
const { params, granularity } = filter
const measure = computed<Measure>(() =>
  filter.values.measure === 'streams' ? 'streams' : 'playtime',
)
const ranked = computed(() => ({ ...params.value, metric: measure.value }))

/* ---- What stands out ------------------------------------------------------------------- */

const highlights = useData<Highlights>(() => query('/record/highlights', params.value))
const dayOf = (iso: string) => formatDate(toDay(new Date(iso)))
/** `mark` = number of its mark on the disc. */
const tiles = computed(() => {
  const h = highlights.data.value
  const [streak, session, day, first, worm] = [
    ...[h?.longestStreak, h?.longestSession, h?.biggestDay, h?.firstPlay, h?.earworm],
  ] as const
  return [
    {
      ...{ mark: 1, label: t('record.streak') },
      value: streak && tn('time.days', streak.days),
      hint:
        streak && t('time.fromTo', { from: formatDate(streak.from), to: formatDate(streak.to) }),
    },
    {
      ...{ mark: 2, label: t('record.session') },
      value: session && duration(session.ms),
      hint: session && `${dayOf(session.start)}, ${streams(session.plays)}`,
    },
    {
      ...{ mark: 4, label: t('record.biggestDay') },
      value: day && duration(day.ms),
      hint: day && `${formatDate(day.date)}, ${streams(day.plays)}`,
    },
    {
      ...{ mark: 3, label: t('record.firstPlay') },
      value: first && dayOf(first.playedAt),
      hint: first && `${first.trackName}, ${first.artistName}`,
    },
    {
      ...{ mark: null, label: t('record.earworm') },
      value: worm && streams(worm.plays),
      hint: worm && t('record.earwormHint', { track: worm.trackName, artist: worm.artistName }),
    },
  ].map((tile) => ({ ...tile, value: tile.value || '–', hint: tile.hint || undefined }))
})

/* ---- Record ------------------------------------------------------------------------------ */

const points = useData<HistoryPoints>(() => query('/history/points', params.value))
const span = computed(() => {
  const times = points.data.value?.t
  if (!times?.length) return undefined
  const day = (time: number) => formatDate(toDay(new Date(time)))
  return t('record.discHint', { from: day(times[0]!), to: day(times.at(-1)!) })
})
const disc = ref<InstanceType<typeof RecordDisc> | null>(null)

/** Round and as big as the box allows. */
const discBox = ref<HTMLElement | null>(null)
const discHeight = ref(480)
const observer = new ResizeObserver(([entry]) => {
  discHeight.value = Math.round(Math.min(720, Math.max(300, entry!.contentRect.width)))
})
watch(discBox, (el, before) => {
  if (before) observer.unobserve(before)
  if (el) observer.observe(el)
})
onBeforeUnmount(() => observer.disconnect())

/* ---- Artists -------------------------------------------------------------------------------- */

const artists = useData<ArtistSeries, { step: Granularity; unit: Measure }>(
  () =>
    query('/record/streams-by-artist', {
      ...ranked.value,
      granularity: granularity.value,
      top: 10,
    }),
  () => ({ step: granularity.value, unit: measure.value }),
)
const step = computed(() => artists.shown.value.step)
const unit = computed(() => artists.shown.value.unit)
const topArtists = computed(() => artists.data.value?.artists ?? [])
const ranking = computed(() =>
  topArtists.value.map((name, i) => ({
    name,
    total: artists.data.value!.values[i]!.reduce((sum, value) => sum + value, 0),
  })),
)
const steps = computed(() =>
  (artists.data.value?.buckets ?? []).map((b) => bucketTime(b, step.value)),
)
/** Only the years where there is no room for every month. */
const stepLabels = computed(() =>
  steps.value.map((time) => {
    if (step.value !== 'month') return formatTick(time, 'day')
    const isLong = steps.value.length > 24
    return !isLong || new Date(time).getMonth() === 0 ? formatTick(time, 'month') : ''
  }),
)
const inUnit = (values: number[]) => values.map((value) => toChart(value, unit.value))
const series = computed((): Series[] => [
  ...topArtists.value.map((name, i) => ({ name, values: inUnit(artists.data.value!.values[i]!) })),
  { name: t('charts.others'), values: inUnit(artists.data.value!.other), slot: REST },
])

const years = useData<YearTopArtist[], Measure>(
  () => query('/record/top-artist-per-year', ranked.value),
  () => measure.value,
)
const yearTiles = computed(() =>
  (years.data.value ?? []).map((year) => ({
    time: String(year.year),
    name: year.artistName,
    note: years.shown.value === 'playtime' ? duration(year.playtimeMs) : streams(year.streams),
    // Not among the top 10: grey.
    slot: topArtists.value.indexOf(year.artistName) + 1,
  })),
)

/* ---- Wearing out ----------------------------------------------------------------------------- */

const wearOut = useData<WearOut>(() => query('/record/wear-out', params.value))
const times = (number: number) => {
  const last = wearOut.data.value?.steps.at(-1)?.n
  return t(number === last ? 'record.wearOutLast' : 'record.wearOutTime', { number })
}
const percent = (share: number) => formatPercent(share, 1)
/** Whole numbers where they are, or two lines would have the same. */
const percentAxis = (share: number) =>
  formatPercent(share, Math.abs(share * 100 - Math.round(share * 100)) > 0.01 ? 1 : 0)
</script>

<template>
  <div class="page record">
    <PageHeader :title="t('nav.record')" />
    <PlayFilterBar :filter="filter"
      ><MeasureSelect v-model="filter.values.measure"
    /></PlayFilterBar>

    <div class="stat-grid">
      <StatTile
        v-for="tile in tiles"
        :key="tile.label"
        :label="tile.label"
        :value="tile.value"
        :hint="tile.hint"
        :busy="highlights.loading.value"
      />
    </div>

    <div class="box-grid">
      <DataBox
        class="disc-box"
        :title="t('record.disc')"
        :subtitle="span"
        :state="points"
        :empty="!points.data.value?.t.length"
      >
        <template #action>
          <button
            type="button"
            class="btn btn-icon btn-ghost"
            :aria-label="t('area.fit')"
            :title="t('area.fit')"
            @click="disc?.resetView()"
          >
            <AppIcon name="fit" />
          </button>
        </template>
        <div class="disc-and-names">
          <div ref="discBox" class="disc">
            <RecordDisc
              ref="disc"
              :points="points.data.value!"
              :top-artists="topArtists"
              :highlights="highlights.data.value"
              :height="discHeight"
            />
            <p class="muted xsmall help">{{ t('record.discHelp') }}</p>
          </div>
          <div class="names">
            <h3>{{ t('record.topArtists') }}</h3>
            <ol class="list">
              <li v-for="({ name, total }, i) in ranking" :key="name">
                <!-- The disc is dark in both themes, so its colours are too. -->
                <span
                  class="key"
                  data-theme="dark"
                  :style="{ background: seriesVar(i + 1) }"
                ></span>
                <span class="ellipsis" :title="name">{{ name }}</span>
                <span class="muted small tabular">{{ amount(total, unit) }}</span>
              </li>
              <li>
                <span class="key is-rest"></span>
                <span>{{ t('record.everyoneElse') }}</span>
              </li>
            </ol>
            <ul class="list marks" role="list">
              <li v-for="tile in tiles.filter((x) => x.mark && x.hint)" :key="tile.label">
                <span class="number">{{ tile.mark }}</span>
                <span class="ellipsis">{{ tile.label }}</span>
                <span class="muted small tabular">{{ tile.value }}</span>
              </li>
            </ul>
          </div>
        </div>
      </DataBox>

      <WeekHourBox :params="params" />

      <DataBox
        class="span-2"
        :title="t('record.who')"
        :subtitle="`${t(`measure.${unit}`)} ${t(`per.${step}`)}`"
        :state="artists"
        :empty="!steps.length"
      >
        <BarChart
          :title="t('record.who')"
          :labels="stepLabels"
          :long-labels="steps.map((time) => bucketName(time, step))"
          :series="series"
          :format="(value) => chartAmount(value, unit)"
          :axis-format="(value) => chartAxis(value, unit)"
        />
      </DataBox>

      <DataBox
        :title="t('record.wearOut')"
        :subtitle="t('record.wearOutHint')"
        :state="wearOut"
        :empty="(wearOut.data.value?.steps.length ?? 0) < 2"
        :empty-text="t('streams.tooFew')"
      >
        <LineChart
          counted
          :title="t('record.wearOut')"
          :lines="[
            {
              name: t('record.wearOut'),
              points: wearOut.data.value!.steps.map(({ n, skipRate }) => [n, skipRate]),
            },
          ]"
          :format="percent"
          :axis-format="percentAxis"
          :time-name="times"
          :reference="{
            value: wearOut.data.value!.average,
            label: t('record.average', { value: percent(wearOut.data.value!.average) }),
          }"
          :marker="
            wearOut.data.value!.tiredAt
              ? {
                  at: wearOut.data.value!.tiredAt,
                  label: t('record.tired', { number: wearOut.data.value!.tiredAt }),
                }
              : undefined
          "
        />
      </DataBox>

      <DataBox
        class="years"
        :title="t('record.years')"
        :subtitle="t('record.yearsHint')"
        :state="years"
        :empty="!yearTiles.length"
        kind="rows"
      >
        <TimeTiles :title="t('record.years')" :tiles="yearTiles" />
      </DataBox>
    </div>
  </div>
</template>

<style scoped>
.record {
  gap: var(--space-4);
}

.disc-and-names {
  display: grid;
  align-items: center;
  gap: var(--space-5) var(--space-7);
}

.help {
  display: none;
  text-align: center;
}

@media (hover: hover) {
  .help {
    display: block;
  }
}

.names {
  display: grid;
  align-content: center;
  gap: var(--space-2);
}

h3 {
  font-size: var(--fs-md);
}

.names li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 32px;
  font-size: var(--fs-md);
}

.names li > :nth-child(2) {
  flex: 1;
}

.key {
  flex: none;
  width: 12px;
  height: 12px;
  border-radius: 3px;
}

.is-rest {
  background: var(--muted);
  opacity: 0.6;
}

.marks {
  margin-top: var(--space-2);
  padding-top: var(--space-2);
  border-top: 1px solid var(--divider);
}

/* Like the marks on the disc. */
.number {
  flex: none;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-left: -4px;
  border-radius: 50%;
  background: var(--text);
  color: var(--bg);
  font-size: var(--fs-2xs);
  font-weight: 600;
}

@media (min-width: 720px) {
  .disc-and-names {
    grid-template-columns: minmax(0, 1fr) minmax(240px, 320px);
  }

  /*
   * Five boxes, every row full. The disc has its own row, from 2000 px on it stands beside the others
   * and is two rows high. `dense`: a small box fills the hole before a wide one.
   */
  .box-grid {
    grid-auto-flow: dense;
  }

  .disc-box {
    grid-column: 1 / -1;
  }

  .years {
    grid-column: span 2;
  }
}

@media (min-width: 2000px) {
  .disc-box {
    grid-area: span 2 / span 2;
  }

  .years {
    grid-column: 1 / -1;
  }
}

@media (min-width: 3000px) {
  .years {
    grid-column: span 4;
  }
}

/* Five key figures: 3 + 2 until all of them fit into one row. */
@media (min-width: 720px) and (max-width: 1359.98px) {
  .stat-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }

  .stat-grid > * {
    grid-column: span 2;
  }

  .stat-grid > :nth-child(n + 4) {
    grid-column: span 3;
  }
}
</style>
