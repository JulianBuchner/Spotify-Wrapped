/** Answers of the API (backend/src/routes). Everything below `/api` answers with `{ data }`. */

export interface StatsSummary {
  totalStreams: number
  totalPlaytimeMs: number
  distinctTracks: number
  distinctArtists: number
  distinctAlbums: number
  avgPlaytimePerDayMs: number
}

/** One row of a ranking. Which names it has depends on what is ranked. */
export interface TopRow {
  spotifyUri?: string
  playlistUri?: string
  trackName?: string
  artistName?: string
  albumName?: string
  playlistName?: string | null
  streams: number
  playtimeMs: number
}
export const TOP_KINDS = ['songs', 'artists', 'albums', 'playlists'] as const
export type TopKind = (typeof TOP_KINDS)[number]

export interface Playlist {
  playlistUri: string
  playlistName: string | null
  streams: number
}

export interface Play {
  id: string
  playedAt: string
  trackName: string
  artistName: string
  albumName: string | null
  playlistName: string | null
}

/** `total` only comes with the first page. */
export interface PlayPage {
  data: Play[]
  nextCursor: string | null
  /** Streams of every day on this page, `YYYY-MM-DD`, also those that come with another page. */
  days: Record<string, number>
  total?: number
}

export interface ForgottenTrack {
  spotifyUri: string
  trackName: string
  artistName: string
  historicStreams: number
  daysSinceLast: number
}

/** `bucket`: day `2026-12-08`, week `2026-49` (SQLite %W) or month `2026-12`. */
export interface BucketValue {
  bucket: string
  value: number
}
export interface DiscoveryPoint {
  bucket: string
  new: number
  cumulative: number
}

/** Parallel arrays, because there are more than 200,000 plays. */
export interface HistoryPoints {
  /** Start in milliseconds, ascending. */
  t: number[]
  /** Milliseconds listened. */
  d: number[]
  track: string[]
  /** The artists as recorded, to show. The data export only has the artist of the album. */
  artist: string[]
  /** Further artists of the track that `artist` lacks. Null = none. */
  moreArtists: (string | null)[]
  /** The artist it counts for in rankings. Null = the same text as `artist`. */
  mainArtist: (string | null)[]
  playlist: (string | null)[]
}

/** Weekday as in SQLite: 0 = Sunday. */
export interface WeekHourCell {
  weekday: number
  hour: number
  value: number
}

/** `values[artist][bucket]` */
export interface ArtistSeries {
  buckets: string[]
  artists: string[]
  values: number[][]
  other: number[]
}

export interface YearTopArtist {
  year: number
  artistName: string
  streams: number
  playtimeMs: number
}

/** Days are `YYYY-MM-DD`, moments ISO. */
export interface Highlights {
  longestStreak: { days: number; from: string; to: string } | null
  longestSession: { ms: number; start: string; end: string; plays: number } | null
  biggestDay: { date: string; ms: number; plays: number } | null
  firstPlay: { playedAt: string; trackName: string; artistName: string } | null
  earworm: Earworm | null
}

/** Most plays of one song within 7 days. */
export interface Earworm {
  spotifyUri: string
  trackName: string
  artistName: string
  plays: number
  weekStart: string
}

/** Rates are 0 to 1. */
export interface WearOut {
  steps: { n: number; skipRate: number; plays: number }[]
  average: number
  tiredAt: number | null
}
export interface SkipRateYear {
  year: number
  plays: number
  skipRate: number
}
export interface ExploreObsessYear {
  year: number
  newArtistShare: number
  top10Share: number
}

export interface GenreSummary {
  artistsTotal: number
  artistsWithGenres: number
  artistsWithGroup: number
  tracksTotal: number
  tracksUnresolved: number
  coverage: { ms: number; mappedMs: number; share: number }
  lastFetchedAt: string | null
  unmappedGenres: { genre: string; ms: number }[]
  unmappedArtists: { artistName: string; ms: number; streams: number }[]
}

/** `values[row][bucket]`, the biggest row first. */
export interface GenreOverTime {
  buckets: string[]
  rows: { key: string; label: string; total: number }[]
  values: number[][]
}

/** 18 groups, or their 8 broad parents. */
export type GenreLevel = 'group' | 'broad'

/** Years in a row with the same strongest group. */
export interface GenreEra {
  group: string
  label: string
  start: number
  end: number
}

export interface GenreArtist {
  artistName: string
  ms: number
  streams: number
  genres: string[]
}

export interface SpotifyStatus {
  loginExpired: boolean
  since: string | null
  expiresAt: string | null
}

/** The rules the backend works with and the state of the recording, for the page "So funktioniert's". */
export interface AppInfo {
  /** Names in `...Ms` are milliseconds, in `...Days` days, shares 0 to 1. */
  rules: {
    pollMs: number
    restartAfterMs: number
    fullPlaySlackMs: number
    gapAfterMs: number
    recentLimit: number
    loginDays: number
    skipMs: number
    sessionGapMs: number
    earwormDays: number
    forgottenDays: number
    wearOutMinPlays: number
    fullYearShare: number
    genreGroups: number
    broadGroups: number
    artistOverrides: number
    enrichMs: number
    cacheMs: number
    longCacheMs: number
    pointsCacheMs: number
    /** `YYYY-MM-DD` */
    startTimesSince: string
  }
  status: {
    recording: boolean
    /** Null = no answer from Spotify since the start of the server. */
    lastPollAt: string | null
    lastPlay: { playedAt: string; trackName: string; artistName: string } | null
    /** Plays of the last gap and the day they were filled in. */
    recovered: { day: string; plays: number } | null
    login: SpotifyStatus
  }
  /** A source without plays is missing. */
  sources: Partial<
    Record<'import' | 'api' | 'recent', { plays: number; first: string; last: string }>
  >
  playlistsSince: string | null
}

/** What a chart counts. */
export type Measure = 'playtime' | 'streams'
