<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { getRecentPlays, isFetching } from "../api";
import DateRangeFilter from "../components/DateRangeFilter.vue";
import PlaylistFilter from "../components/PlaylistFilter.vue";
import Skeleton from "../components/Skeleton.vue";
import { formatNumber } from "../lib/format";
import type { DateWindow, RecentPlay } from "../types";

const PAGE_SIZE = 50;
const REFRESH_MS = 60_000;

const window_ = ref<DateWindow>({ range: "all_time", from: "", to: "" });
const playlist = ref(""); // contextUri; "" = all — only new plays carry context

// The search box debounces into `search`, so typing doesn't fire a request per key.
const searchInput = ref("");
const search = ref("");
let searchTimer = 0;
watch(searchInput, (v) => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    search.value = v.trim();
  }, 250);
});

// shallowRef: rows only ever get replaced or appended as a whole array.
const rows = shallowRef<RecentPlay[]>([]);
const total = ref<number | null>(null);
const cursor = ref<string | null>(null);
const loading = ref(false); // first page (filters changed)
const loadingMore = ref(false);
const error = ref<string | null>(null);
const moreError = ref<string | null>(null);

// Every reload bumps the generation; responses of an older one are dropped
// (a slow page of the previous filters must not land in the new list).
let generation = 0;
// The filters the current list was loaded with; "load more" pages use these.
let active = { window: window_.value, playlist: "", q: "" };
const activeOpts = () => ({ playlist: active.playlist, q: active.q });

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

async function reload() {
  const gen = ++generation;
  active = { window: { ...window_.value }, playlist: playlist.value, q: search.value };
  loading.value = true;
  loadingMore.value = false;
  error.value = null;
  moreError.value = null;
  try {
    const res = await getRecentPlays(active.window, { ...activeOpts(), limit: PAGE_SIZE });
    if (gen !== generation) return;
    rows.value = res.data;
    total.value = res.total ?? null;
    cursor.value = res.nextCursor;
  } catch (e) {
    if (gen !== generation) return;
    error.value = errorText(e, "Failed to load plays.");
    rows.value = [];
    total.value = null;
    cursor.value = null;
  } finally {
    if (gen === generation) loading.value = false;
  }
  afterPage(gen);
}

async function loadMore() {
  if (loading.value || loadingMore.value || moreError.value || !cursor.value) return;
  const gen = generation;
  loadingMore.value = true;
  try {
    const res = await getRecentPlays(active.window, {
      ...activeOpts(),
      cursor: cursor.value,
      limit: PAGE_SIZE,
    });
    if (gen !== generation) return;
    rows.value = rows.value.concat(res.data);
    cursor.value = res.nextCursor;
  } catch (e) {
    if (gen === generation) moreError.value = errorText(e, "Failed to load more plays.");
  } finally {
    if (gen === generation) loadingMore.value = false;
  }
  afterPage(gen);
}

function retryMore() {
  moreError.value = null;
  loadMore();
}

// ---------------------------------------------------------------------------
// Infinite scroll: a sentinel below the list loads the next page once it comes
// within 800px of the viewport. The observer only fires on changes, so after
// each page we measure again whether the sentinel is still in reach (tall
// screens, short pages); its last callback may predate the new rows.
// ---------------------------------------------------------------------------
const REACH_PX = 800;
const sentinel = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | null = null;

async function afterPage(gen: number) {
  if (gen !== generation) return;
  await nextTick();
  const el = sentinel.value;
  if (el && el.getBoundingClientRect().top < window.innerHeight + REACH_PX) loadMore();
}

// ---------------------------------------------------------------------------
// Live updates: once a minute, new plays are put on top — only while the list
// is scrolled to the top, so nothing moves under the reader.
// ---------------------------------------------------------------------------
let refreshTimer = 0;

/** A custom window that ended before today cannot get new plays. */
function windowIsClosed(w: DateWindow) {
  if (w.range || !w.to) return false;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return w.to < today;
}

async function refreshTop() {
  if (document.hidden || loading.value || loadingMore.value || error.value) return;
  if (window.scrollY > 300 || windowIsClosed(active.window)) return;
  const gen = generation;
  try {
    const res = await getRecentPlays(active.window, { ...activeOpts(), limit: PAGE_SIZE });
    if (gen !== generation || loading.value) return;
    const top = rows.value[0]?.id;
    const at = top ? res.data.findIndex((r) => r.id === top) : -1;
    if (res.total !== undefined) total.value = res.total;
    if (at === 0) return; // nothing new
    if (at > 0) {
      rows.value = res.data.slice(0, at).concat(rows.value);
      return;
    }
    // More new plays than one page (or an empty list until now): start over,
    // dropping a "load more" page that may be in flight for the old list.
    const next = ++generation;
    loadingMore.value = false;
    moreError.value = null;
    rows.value = res.data;
    cursor.value = res.nextCursor;
    afterPage(next);
  } catch {
    // keep the list as it is; the next tick tries again
  }
}

// ---------------------------------------------------------------------------
// Day groups (local time) for the sticky day headers.
// ---------------------------------------------------------------------------
interface DayGroup {
  key: string;
  label: string;
  plays: RecentPlay[];
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const dayFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" });
const dayFormatYear = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "short",
  day: "numeric",
  year: "numeric",
});

function dayLabel(d: Date, now: Date) {
  if (dayKey(d) === dayKey(now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(d) === dayKey(yesterday)) return "Yesterday";
  return (d.getFullYear() === now.getFullYear() ? dayFormat : dayFormatYear).format(d);
}

const groups = computed<DayGroup[]>(() => {
  const now = new Date();
  const out: DayGroup[] = [];
  for (const play of rows.value) {
    const d = new Date(play.playedAt);
    const key = dayKey(d);
    const last = out[out.length - 1];
    if (last && last.key === key) last.plays.push(play);
    else out.push({ key, label: dayLabel(d, now), plays: [play] });
  }
  return out;
});

/** The last day may continue on the next page: its count is only shown once complete. */
const isComplete = (i: number) => i < groups.value.length - 1 || !cursor.value;

const formatTime = (iso: string) => timeFormat.format(new Date(iso));
const metaLine = (r: RecentPlay) => (r.albumName ? `${r.artistName} · ${r.albumName}` : r.artistName);

const filtered = computed(() => !!playlist.value || !!search.value || window_.value.range !== "all_time");

// ---------------------------------------------------------------------------
// Back to top, once the list has been scrolled a good way down.
// ---------------------------------------------------------------------------
const showTop = ref(false);
function onScroll() {
  showTop.value = window.scrollY > 1200;
}
function toTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) loadMore();
    },
    { rootMargin: `0px 0px ${REACH_PX}px 0px` }
  );
  if (sentinel.value) observer.observe(sentinel.value);
  window.addEventListener("scroll", onScroll, { passive: true });
  refreshTimer = window.setInterval(refreshTop, REFRESH_MS);
  reload();
});

onBeforeUnmount(() => {
  generation++; // drop responses still in flight
  observer?.disconnect();
  window.removeEventListener("scroll", onScroll);
  window.clearInterval(refreshTimer);
  window.clearTimeout(searchTimer);
});

watch([window_, playlist, search], reload, { deep: true });
</script>

<template>
  <div class="recent-page">
    <div class="recent-toolbar">
      <div class="toolbar-left">
        <DateRangeFilter v-model="window_" :busy="isFetching" />
        <PlaylistFilter v-model="playlist" :window="window_" />
      </div>
      <div class="toolbar-right">
        <input
          v-model="searchInput"
          class="input search-input"
          type="search"
          placeholder="Search track, artist or album…"
          aria-label="Search track, artist or album"
        />
      </div>
    </div>

    <section
      class="card recent-card"
      :class="{ dimmed: loading && rows.length > 0 }"
      :aria-busy="loading || loadingMore || undefined"
    >
      <span v-if="loading && rows.length" class="loading-bar" aria-hidden="true" />
      <header class="recent-header">
        <div class="titles">
          <h3 class="recent-title">Recently played</h3>
          <p class="recent-subtitle">Every play, newest first. Scroll down to load older ones.</p>
        </div>
        <div class="header-right">
          <span v-if="loading && rows.length" class="loading-chip" role="status">Loading…</span>
          <span v-if="total !== null" class="count-chip">{{ formatNumber(total) }} plays</span>
        </div>
      </header>

      <p v-if="error" class="recent-error">{{ error }}</p>
      <div v-else-if="loading && !rows.length" class="recent-skeleton">
        <Skeleton kind="rows" :rows="10" />
      </div>
      <p v-else-if="!rows.length" class="recent-empty">
        {{ filtered ? "No plays match these filters." : "No plays yet." }}
      </p>

      <div v-else class="days">
        <section v-for="(g, i) in groups" :key="g.key" class="day">
          <h4 class="day-head">
            <span>{{ g.label }}</span>
            <span v-if="isComplete(i)" class="day-count">
              {{ formatNumber(g.plays.length) }} {{ g.plays.length === 1 ? "play" : "plays" }}
            </span>
          </h4>
          <ul class="day-list">
            <li v-for="r in g.plays" :key="r.id" class="play-row">
              <time class="time" :datetime="r.playedAt">{{ formatTime(r.playedAt) }}</time>
              <span class="names">
                <span class="track" :title="r.trackName">{{ r.trackName }}</span>
                <span class="meta" :title="metaLine(r)">{{ metaLine(r) }}</span>
              </span>
              <span
                v-if="r.playlistName"
                class="playlist-chip"
                :title="`Played from ${r.playlistName}`"
              >
                {{ r.playlistName }}
              </span>
            </li>
          </ul>
        </section>
      </div>

      <div v-if="rows.length && !error" class="list-foot">
        <span v-if="loadingMore" class="loading-chip" role="status">Loading more…</span>
        <template v-else-if="moreError">
          <span class="recent-error">{{ moreError }}</span>
          <button type="button" class="btn" @click="retryMore">Retry</button>
        </template>
        <button v-else-if="cursor" type="button" class="btn" @click="loadMore">Load more</button>
        <span v-else class="list-end">That's every play in this range.</span>
      </div>
      <div ref="sentinel" class="sentinel" aria-hidden="true" />
    </section>

    <button v-if="showTop" type="button" class="btn to-top" aria-label="Back to top" @click="toTop">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      Top
    </button>
  </div>
</template>

<style scoped>
.recent-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.recent-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.toolbar-left {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.search-input {
  width: 280px;
}

.recent-card {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 16px 18px;
  gap: 8px;
  transition: opacity 0.2s;
}
.dimmed {
  opacity: 0.55;
}

.recent-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.titles {
  min-width: 0;
}
.recent-title {
  font-size: 14px;
  font-weight: 600;
}
.recent-subtitle {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-3);
}
.header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.count-chip {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  background: var(--bg-surface-2);
  border: 1px solid var(--border);
  padding: 3px 10px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}

.recent-error {
  margin: 8px 0;
  font-size: 13px;
  color: var(--danger);
}
.recent-empty {
  margin: 8px 0;
  font-size: 13px;
  color: var(--text-3);
}
.recent-skeleton {
  padding-top: 8px;
}

/* Day header sticks below the app header (58px; two rows = 90px at ≤ 900px). */
.day-head {
  position: sticky;
  top: 58px;
  z-index: 1;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 0 -18px;
  padding: 12px 18px 6px;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-1);
}
.day-count {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.day-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.play-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 7px 0;
  border-bottom: 1px solid var(--grid);
}
.play-row:last-child {
  border-bottom: none;
}
.time {
  flex-shrink: 0;
  min-width: 44px;
  font-size: 12px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.names {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.track {
  font-size: 13.5px;
  font-weight: 550;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.meta {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.playlist-chip {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 500;
  color: var(--accent-text);
  background: var(--accent-softer);
  border: 1px solid var(--accent-soft);
  padding: 1px 8px;
  border-radius: 999px;
  max-width: 200px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.list-foot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 44px;
  padding-top: 8px;
  border-top: 1px solid var(--grid);
}
.list-foot .recent-error {
  margin: 0;
}
.list-end {
  font-size: 12px;
  color: var(--text-3);
}
.sentinel {
  height: 1px;
}

.to-top {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 5;
  box-shadow: var(--shadow-card);
}
.to-top svg {
  width: 14px;
  height: 14px;
}

/* narrow ≤ 900px: the app header has two rows (breakpoints: 640 phone, 900 narrow, 1024 tablet) */
@media (max-width: 900px) {
  .day-head {
    top: 90px;
  }
}

/* phone ≤ 640px: full-width search, tighter card and rows, shorter playlist chip */
@media (max-width: 640px) {
  .recent-page {
    gap: 12px;
  }
  .recent-toolbar,
  .toolbar-left {
    gap: 10px;
  }
  .toolbar-left,
  .toolbar-right {
    width: 100%;
  }
  .search-input {
    flex: 1 1 160px;
    width: auto;
    min-width: 0;
  }
  .recent-card {
    padding: 12px;
  }
  .day-head {
    margin: 0 -12px;
    padding: 10px 12px 6px;
  }
  .play-row {
    gap: 10px;
  }
  .time {
    min-width: 38px;
  }
  .playlist-chip {
    max-width: 96px;
  }
  .to-top {
    right: 16px;
    bottom: 16px;
  }
}
</style>
