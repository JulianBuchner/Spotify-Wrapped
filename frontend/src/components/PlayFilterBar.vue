<script setup lang="ts">
/** Period and playlist, the filters of every page. A page puts its own fields into the slot. */
import { computed, watch } from 'vue'
import { query, useData } from '@/api/plays'
import FilterBar from '@/components/filter/FilterBar.vue'
import PeriodFilter from '@/components/filter/PeriodFilter.vue'
import { PERIODS, type PlayFilter } from '@/composables/usePlayFilter'
import { t } from '@/i18n'
import type { Playlist } from '@shared/types'

const props = defineProps<{ filter: PlayFilter }>()
const { values, period, range, changed, reset } = props.filter

const playlists = useData<Playlist[]>(() => query('/playlists', range.value))
const list = computed(() => playlists.data.value ?? [])

// Without a play in the new period the page would only be empty. While they load nobody knows.
watch(playlists.data, (loaded) => {
  if (!loaded || !values.playlist) return
  if (!loaded.some(({ playlistUri }) => playlistUri === values.playlist)) values.playlist = ''
})
</script>

<template>
  <FilterBar :changed="changed" @reset="reset">
    <PeriodFilter
      v-model:period="period"
      v-model:from="values.from"
      v-model:to="values.to"
      :periods="PERIODS"
    />
    <!-- Plays have a playlist only since the app records them itself. -->
    <select
      v-if="list.length || values.playlist"
      v-model="values.playlist"
      class="select playlist"
      :aria-label="t('filter.playlist')"
    >
      <option value="">{{ t('filter.allPlaylists') }}</option>
      <option v-for="p in list" :key="p.playlistUri" :value="p.playlistUri">
        {{ p.playlistName ?? t('filter.unknownPlaylist') }}
      </option>
    </select>
    <slot />
  </FilterBar>
</template>

<style scoped>
@media (min-width: 640px) {
  .playlist {
    max-width: 240px;
  }
}
</style>
