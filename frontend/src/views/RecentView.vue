<script setup lang="ts">
/** Every play, newest first, in groups by day. More of them load while scrolling. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { api, errorMessage } from '@/api/client'
import { query } from '@/api/plays'
import FirstArtistChip from '@/components/FirstArtistChip.vue'
import PlayFilterBar from '@/components/PlayFilterBar.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import BusyArea from '@/components/ui/BusyArea.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import GroupedList, { type Group } from '@/components/ui/GroupedList.vue'
import LoadState from '@/components/ui/LoadState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import SearchField from '@/components/ui/SearchField.vue'
import { useDebounced } from '@/composables/useDebounced'
import { usePlayFilter } from '@/composables/usePlayFilter'
import { t } from '@/i18n'
import { formatClock, formatDay } from '@/i18n/format'
import { addDays, toDay } from '@/lib/days'
import { streams } from '@/lib/plays'
import type { Play, PlayPage } from '@shared/types'

const PAGE = 50
/** New plays appear on top once a minute, but only there, so that nothing moves while reading. */
const REFRESH_MS = 60_000
const AT_TOP_PX = 300
/** The next page loads before the end is in sight. */
const REACH_PX = 800

const filter = usePlayFilter('all', { q: '', first: '' })
const search = useDebounced(() => filter.values.q.trim())
const path = computed(() =>
  query('/recently-played', {
    ...filter.params.value,
    q: search.value,
    first: search.value && filter.values.first === '1' ? '1' : '',
    limit: PAGE,
  }),
)

const plays = shallowRef<Play[]>([])
const total = ref(0)
/** Streams per day, also of a day that goes on with the next page. */
const perDay = shallowRef<Record<string, number>>({})
const cursor = ref<string | null>(null)
const ready = ref(false)
const busy = ref(false)
const loadingMore = ref(false)
// The errors, not their texts: those follow a change of the language.
const failure = shallowRef<unknown>(null)
const moreFailure = shallowRef<unknown>(null)

/** Goes up with every new list. Answers for an older one are dropped. */
let list = 0

function show(page: PlayPage) {
  plays.value = page.data
  total.value = page.total ?? page.data.length
  perDay.value = page.days
  cursor.value = page.nextCursor
}

async function load() {
  const mine = ++list
  busy.value = true
  loadingMore.value = false
  failure.value = moreFailure.value = null
  try {
    const page = await api.get<PlayPage>(path.value)
    if (mine !== list) return
    show(page)
    ready.value = true
  } catch (err) {
    if (mine !== list) return
    failure.value = err
    ready.value = false
  }
  busy.value = false
  void fill(mine)
}

async function loadMore() {
  if (busy.value || loadingMore.value || !cursor.value) return
  const mine = list
  loadingMore.value = true
  moreFailure.value = null
  try {
    const page = await api.get<PlayPage>(`${path.value}&cursor=${encodeURIComponent(cursor.value)}`)
    if (mine !== list) return
    plays.value = [...plays.value, ...page.data]
    perDay.value = { ...perDay.value, ...page.days }
    cursor.value = page.nextCursor
  } catch (err) {
    if (mine === list) moreFailure.value = err
  }
  if (mine !== list) return
  loadingMore.value = false
  if (!moreFailure.value) void fill(mine)
}

const end = ref<HTMLElement | null>(null)
/** The observer only reports changes: on a high screen the end may still be in reach. */
async function fill(mine: number) {
  await nextTick()
  if (mine !== list || !end.value) return
  if (end.value.getBoundingClientRect().top < window.innerHeight + REACH_PX) void loadMore()
}

async function refresh() {
  const isIdle = ready.value && !busy.value && !loadingMore.value && !document.hidden
  if (!isIdle || window.scrollY > AT_TOP_PX || filter.isOver.value) return
  const mine = list
  try {
    const page = await api.get<PlayPage>(path.value)
    if (mine !== list || busy.value) return
    const known = page.data.findIndex(({ id }) => id === plays.value[0]?.id)
    total.value = page.total ?? total.value
    if (known > 0) {
      plays.value = [...page.data.slice(0, known), ...plays.value]
      perDay.value = { ...perDay.value, ...page.days }
    }
    // More new ones than a page has: start again. A page still under way belongs to the old list.
    if (known < 0) {
      list++
      loadingMore.value = false
      show(page)
      void fill(list)
    }
  } catch {
    // The list stays as it is, the next minute tries again.
  }
}

const isFarDown = ref(false)
const onScroll = () => (isFarDown.value = window.scrollY > 1200)
const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })

let observer: IntersectionObserver | null = null
let timer = 0
onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting) && !moreFailure.value) void loadMore()
    },
    { rootMargin: `0px 0px ${REACH_PX}px 0px` },
  )
  window.addEventListener('scroll', onScroll, { passive: true })
  timer = window.setInterval(() => void refresh(), REFRESH_MS)
})
watch(end, (el, before) => {
  if (before) observer?.unobserve(before)
  if (el) observer?.observe(el)
})
onBeforeUnmount(() => {
  list++
  observer?.disconnect()
  window.removeEventListener('scroll', onScroll)
  clearInterval(timer)
})
watch(path, load, { immediate: true })

function dayName(day: string): string {
  const today = toDay(new Date())
  if (day === today) return t('day.today')
  return day === addDays(today, -1) ? t('day.yesterday') : formatDay(day)
}

const groups = computed(() => {
  const days: Group<Play>[] = []
  for (const play of plays.value) {
    const key = toDay(new Date(play.playedAt))
    if (days.at(-1)?.key !== key) {
      const count = perDay.value[key]
      days.push({ key, label: dayName(key), note: count ? streams(count) : undefined, items: [] })
    }
    days.at(-1)!.items.push(play)
  }
  return days
})
</script>

<template>
  <div class="page page-table">
    <PageHeader :title="t('nav.recent')" :subtitle="ready ? streams(total) : undefined" />
    <PlayFilterBar :filter="filter">
      <SearchField
        v-model="filter.values.q"
        :label="t('recent.search')"
        :placeholder="t('recent.search')"
      />
      <FirstArtistChip v-model="filter.values.first" :search="search" />
    </PlayFilterBar>

    <LoadState
      :ready="ready"
      :error="failure ? errorMessage(failure) : null"
      :empty="!plays.length"
      @retry="load"
    >
      <template #empty>
        <EmptyState
          v-if="filter.changed.value"
          icon="search"
          :title="t('filter.noHits')"
          :text="t('filter.noHitsText')"
        >
          <button type="button" class="btn btn-primary" @click="filter.reset()">
            {{ t('filter.reset') }}
          </button>
        </EmptyState>
        <EmptyState
          v-else
          icon="clock"
          :title="t('streams.noneYet')"
          :text="t('streams.noneYetText')"
        />
      </template>

      <BusyArea :busy="busy" kind="rows"
        ><GroupedList :groups="groups" note-beside>
          <template #default="{ item }">
            <div class="list-row play">
              <time class="muted small tabular" :datetime="item.playedAt">
                {{ formatClock(item.playedAt) }}
              </time>
              <span class="list-row-main">
                <span class="list-row-title" :title="item.trackName">{{ item.trackName }}</span>
                <span class="list-row-sub">
                  {{ item.artistName
                  }}<span v-if="item.albumName" class="album-inline"> · {{ item.albumName }}</span>
                </span>
              </span>
              <span class="album ellipsis" :title="item.albumName ?? undefined">
                {{ item.albumName }}
              </span>
              <span class="playlist">
                <span v-if="item.playlistName" class="tag" :title="item.playlistName">
                  <span class="ellipsis">{{ item.playlistName }}</span>
                </span>
              </span>
            </div>
          </template>
        </GroupedList></BusyArea
      >

      <div class="foot">
        <template v-if="moreFailure">
          <span>{{ errorMessage(moreFailure) }}</span>
          <button type="button" class="btn" @click="loadMore">{{ t('common.retry') }}</button>
        </template>
        <span v-else-if="loadingMore" class="muted" role="status">{{ t('common.loading') }}</span>
        <button v-else-if="cursor" type="button" class="btn" @click="loadMore">
          {{ t('recent.more') }}
        </button>
        <span v-else class="muted small">{{ t('recent.end') }}</span>
      </div>
      <div ref="end" aria-hidden="true"></div>
    </LoadState>

    <button
      v-if="isFarDown"
      type="button"
      class="btn btn-icon to-top"
      :aria-label="t('recent.toTop')"
      :title="t('recent.toTop')"
      @click="toTop"
    >
      <AppIcon name="arrow-up" />
    </button>
  </div>
</template>

<style scoped>
.play {
  font-size: var(--fs-md);
}

.play time {
  flex: none;
  width: 40px;
}

.album {
  display: none;
}

.playlist {
  flex: none;
  max-width: 36%;
  min-width: 0;
}

.tag {
  max-width: 100%;
}

/* The free space goes between the columns, not all of it before the playlist. */
@media (min-width: 1024px) {
  .play {
    display: grid;
    grid-template-columns: 40px minmax(0, 2fr) minmax(0, 1.4fr) minmax(0, 0.8fr);
    gap: var(--space-4);
  }

  .album {
    display: block;
    color: var(--text-2);
  }

  .album-inline {
    display: none;
  }

  .playlist {
    max-width: none;
    text-align: right;
  }
}

.foot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  min-height: var(--touch);
}

.to-top {
  position: fixed;
  right: var(--gutter);
  bottom: calc(var(--space-6) + env(safe-area-inset-bottom));
  z-index: var(--z-fab);
  background: var(--raised);
  box-shadow: var(--shadow-fab);
}
</style>
