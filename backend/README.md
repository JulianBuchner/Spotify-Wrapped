# Backend — API + Spotify poller

Fastify server with two jobs:

1. **Record**: poll Spotify's `currently-playing` endpoint every `POLL_INTERVAL_SECONDS` (default 15s) for every connected account and write one row per play into SQLite — including the playback context (playlist/album/artist it was played from).
2. **Serve**: aggregate that play log into a REST API for the dashboard.

**Stack:** Node 20 · TypeScript · Fastify 5 · Prisma 7 (better-sqlite3 adapter) · axios · SQLite.

## Setup

```bash
cp .env.example .env        # fill in your Spotify app credentials
npm install
npx prisma migrate deploy   # creates dev.db + tables on first run
npx prisma generate
npm run connect             # OAuth login per Spotify account, again every 6 months
npm run dev                 # ts-node-dev with auto-reload, port 3000
```

`npm run connect` prints an authorize URL; open it, approve, and paste the `code=` back into the prompt. Tokens are stored in the DB and the access token is refreshed automatically, but Spotify ends every login [6 months after it](https://developer.spotify.com/blog/2026-06-18-refresh-token-expiration): run `connect` again then, against the same DB. The running server uses the new login from its next poll on. Requested scopes include `playlist-read-private` / `playlist-read-collaborative` so playlist names can be resolved — if you connected before those scopes existed, re-run `connect` once.

### Scripts

| Script | What it does |
|---|---|
| `npm run dev` | run with auto-reload (ts-node-dev) |
| `npm run build` | compile TypeScript → `dist/` |
| `npm start` | run compiled `dist/server.js` (production/pm2) |
| `npm run connect` | Spotify OAuth login, stores tokens in DB; needed again every 6 months (on the server: `node dist/connect.js`) |
| `npm run backfill:playlist-names` | one-off: resolve + fill missing `playlistName`s (idempotent) |
| `npm run backfill:api-durations` | one-off after the 2026-10-24 duration fix: moves the track length of old api rows to `trackDurationMs` and caps `durationMs` by the gap to the next play (idempotent) |
| `npm run enrich:catalog` | fills the `Track`/`Artist` catalog from Spotify for every play and assigns genre groups, then prints the coverage report (idempotent + resumable: only missing rows are fetched). Flags: `-- --reassign` re-runs the rules in `src/data/genreGroups.ts` for **all** artists (after editing the rule table), `-- --refresh` also refetches artists older than 90 days. Takes a lock file (`dev.db.enrich.lock`) so it never runs beside the server's own enrichment |
| `npm run studio` | Prisma Studio DB browser |
| `npm run migrate:dev` / `migrate:deploy` | create / apply migrations |

## How the poller works (`src/poller.ts`)

- Polls each `SpotifyAccount` on the interval; ignores anything that isn't an actively playing track.
- Estimates the track's start time from the local clock as `now - progress_ms` (not from the API's `timestamp`: that is the last playback state change, not the fetch time, and may not move on a repeat-one loop). Dedupes via an in-memory last-seen map **and** a DB check (same URI within ±60s, at most ±half the track), so process restarts don't double-insert.
- **Restarts and repeat-one loops** (`src/lib/playRestart.ts`) count as a new play: same URI, progress jumped back, the previous run got past 30 s (half the track for short ones), and the new position is at most the time since the last poll (≥ 10 s) + 5 s, i.e. only reachable by starting from 0 since then. A seek back to the middle of the track stays the same play. A restart seen this way skips the DB check. The finished play is closed at the position it must have reached (last progress + time since the poll − new progress, unless that poll found it paused), so a loop counts as played to the end.
- `api` rows written before this fix (Nov 2026) took the start from `timestamp - progress_ms`, so their `playedAt` is typically a few seconds (up to ~15 s) early.
- **Expired login**: once Spotify answers `invalid_grant`, the token is not sent again and the poller stays quiet until `connect` stores a new one. `/api/spotify/status` reports it and the app shows a notice, also in the week before. The end is not in any answer of Spotify, so `connect` stores when the login happened (`SpotifyAccount.authorizedAt`).
- **Gaps** (`src/lib/missedPlays.ts`): after the first successful poll since boot, or since a break of more than 5 min, the plays that ended after the last recorded one are taken from `GET /me/player/recently-played` and stored with `source = 'recent'`. Spotify keeps only the last 50 plays there and gives their **end** time (`played_at`) without the time listened, so `playedAt` and `durationMs` are estimates: the full track, or the time since the previous play ended if that is shorter. Anything older is only in the data export.
- **Errors**: every Spotify call goes through `src/lib/spotifyHttp.ts`, which turns an `AxiosError` into a `SpotifyApiError` without the request. Never call Spotify with plain axios: logging its errors writes the client secret and the tokens to the journal.
- Records the playback **context**: `contextType` + `contextUri` straight from the API, and `playlistName` resolved via `GET /playlists/{id}?fields=name` behind an in-memory cache (24h TTL, 1h for failures). When the Web API answers 403/404 — notably Spotify-owned algorithmic/editorial playlists, which 404 since Spotify's Nov 2024 API change — resolution falls back to the public no-auth **oEmbed** endpoint (`https://open.spotify.com/oembed`). Name resolution failing entirely never blocks the insert — the name just stays `null`, and `npm run backfill:playlist-names` can fill it in later.

Plays recorded before the context feature existed have `null` context columns; Spotify offers no way to backfill *those* (the backfill script only names playlists whose URI was recorded).

## Data model (`prisma/schema.prisma`)

`User` ←1:1→ `SpotifyAccount` (OAuth tokens) and `User` ←1:n→ `Play`:

| `Play` column | Meaning |
|---|---|
| `spotifyUri`, `spotifyId` | track identity |
| `trackName`, `artistName`, `albumName` | denormalized display fields; `artistName` has every artist of the track in `api` and `recent` rows, only the album artist in `import` rows, so never group by it (see [Main artist](#main-artist)) |
| `playedAt`, `durationMs` | when the play started + ms actually listened (import: `ms_played`; api: grows with every poll while the track plays) |
| `trackDurationMs` | full track length, `api` and `recent` rows only |
| `contextType`, `contextUri`, `playlistName` | what it was played *from* |
| `source` | `api` (poller), `recent` (filled in after a gap, times estimated) or `import` (Spotify Extended Streaming History export) |

Catalog tables filled by `npm run enrich:catalog` (and kept current by the server, see [Genres](#genres)). `Play` rows never change; joins go `Play.spotifyId → Track.spotifyId → Artist(Track.primaryArtistId)`:

| Table / column | Meaning |
|---|---|
| `Track.spotifyId` (PK), `name`, `albumName`, `releaseDate`, `durationMs`, `imageUrl` | track metadata from `GET /tracks?ids=`; `releaseDate` as Spotify gives it (`YYYY`, `YYYY-MM` or `YYYY-MM-DD`), `imageUrl` = the 300 px album image |
| `Track.primaryArtistId`, `artistIds` | `artists[0].id` (the artist whose genres count for the play) and the full id list as a JSON array. A track Spotify no longer knows is stored with `primaryArtistId = null`, `artistIds = '[]'` and the play's `trackName`, so it is not refetched every run |
| `Artist.spotifyId` (PK), `name`, `genres`, `imageUrl`, `popularity` | from `GET /artists?ids=`; `genres` is the JSON array exactly as returned (may be `[]`) |
| `Artist.group` | readable genre group from the rule table (`src/data/genreGroups.ts`), `null` = unmapped |
| `fetchedAt` (both) | when the row was fetched; `--refresh` refetches artists older than 90 days |

## API

All endpoints are `GET`, only the settings can be changed. Most accept a date window — either `?range=today|this_week|previous_week|last_week|last_30_days|ytd|last_year|all_time`, a single `?date=YYYY-MM-DD`, or explicit `?from=&to=` — and (where noted) `?playlist=<contextUri>` to scope to one playlist. `this_week`/`previous_week` are Monday-based calendar weeks (server-local time); `last_week` is a rolling 7 days.

Plays are stored as moments in UTC. Every hour, day, week, month and year in an answer is server-local time (`strftime(…, 'localtime')`), also for plays heard in another time zone.

| Endpoint | Returns |
|---|---|
| `/health`, `/api/plays/count` | liveness, total rows |
| `/api/spotify/status` | `{ loginExpired, since, expiresAt }`; `since` = when recording stopped, `null` while the login works; `expiresAt` = 180 days after the login, `null` when that date is unknown |
| `/api/info` | the page _So funktioniert's_: `rules` (the constants the code works with), `status` of the recording, `sources` with their plays and period, `playlistsSince` (see [Info page](#info-page)) |
| `/api/settings` (also `PATCH`) | accent colour and language of the person (`X-Hub-User`, without the hub everybody is `local`) |
| `/api/stats/summary` | totals: streams, playtime, distinct tracks/artists/albums, avg/day *(playlist ✓)* |
| `/api/stats/streams-over-time?granularity=day\|week\|month\|year&metric=streams\|playtime` | time series *(playlist ✓)* |
| `/api/stats/listening-clock` | plays per hour 0–23 *(playlist ✓)* |
| `/api/stats/listening-by-weekday` | plays per weekday, 0=Sun *(playlist ✓)* |
| `/api/stats/discovery` | cumulative first-time-heard tracks *(playlist ✓)* |
| `/api/stats/new-share` | share of streams that were first-ever plays *(playlist ✓)* |
| `/api/stats/duration-distribution?bucketSize=15` | song-length histogram |
| `/api/top/:entity` (`songs\|artists\|albums\|playlists`) | ranked lists, `?sort=streams\|playtime`, paginated; `?total=0` skips the costly distinct-group count *(playlist ✓ for non-playlist entities)* |
| `/api/playlists` | distinct playlists seen *within the date window*, for filter dropdowns |
| `/api/recently-played?limit=&cursor=&q=` + date/playlist filters | plays newest first, one page at a time; `q` matches the track, any of its artists or the album, with `first=1` only the [main artist](#main-artist), `artistName` has all artists the catalog knows (`nextCursor` continues below the last row; `total` with the first page, `days` with the count of every day on the page) |
| `/api/forgotten` | high historic plays, silent for 30+ days |
| `/api/history?q=&limit=&offset=` | paginated raw play log, searchable |
| `/api/history/points` | columnar per-play feed for the listening cloud and the record (parallel arrays `t/track/artist/mainArtist/moreArtists/playlist/d`, `d` = ms listened, `mainArtist` = `null` where it equals `artist`, `moreArtists` = the artists of the track that `artist` lacks or `null`) *(playlist ✓)* |
| `/api/search?q=&types=` | fuzzy search across songs/artists/albums |
| `/api/song/:spotifyUri`, `/api/artist?name=`, `/api/album?name=` | detail + timelines |
| `/api/wrapped/top-artist-per-month`, `/api/wrapped/album-obsessions`, `/api/wrapped/top-albums` | wrapped-style fun facts |
| `/api/record/week-hour-grid?metric=streams\|playtime` | weekday (0=Sun) × hour (local) cells with a value > 0 *(playlist ✓)* |
| `/api/record/streams-by-artist?granularity=day\|week\|month\|year&top=10&metric=streams\|playtime` | top-N artists (1–20) as one series each over time plus `other`; `values[artist][bucket]` *(playlist ✓)* |
| `/api/record/top-artist-per-year?metric=streams|playtime` | #1 artist per calendar year (local) by streams or listening time *(playlist ✓)* |
| `/api/record/highlights` | longest streak of listening days, longest session (20-min gap rule), biggest day, first play, worst earworm (most plays of one track within 7 days); each `null` when the window is empty *(playlist ✓)* |
| `/api/record/earworms?limit=6` | tracks ranked by their best 7-day window (plays, weekStart) *(playlist ✓)* |
| `/api/record/skip-rate-by-year` | plays, skips (< 30 s) and skip rate per calendar year *(playlist ✓)* |
| `/api/record/explore-obsess?metric=playtime|streams` | per year: share on artists first heard that year vs. on the year's top-10 artists *(playlist ✓)* |
| `/api/record/wear-out?maxPlay=30&minPlays=8` | skip rate (< 30 s listened) by nth play of a song; plays are numbered over the whole history, thin trailing steps (< 20 plays) are pooled into the last one *(playlist ✓)* |
| `/api/genres/summary` | catalog health + coverage: artists/tracks counts, `coverage { ms, mappedMs, share, plays, playsWithoutTrack }` for the window, `lastFetchedAt`, top-20 `unmappedGenres` and `unmappedArtists` (with their genres) by listened time *(playlist ✓)* |
| `/api/genres/over-time?level=group|broad&granularity=day\|week\|month\|year&by=group\|genre&top=30&metric=streams\|playtime` | time series per genre group (`by=group`, one group per play = its primary artist's, all groups as rows sorted by total) or per raw Spotify genre (`by=genre`, a play counts once for **every** genre of its primary artist, so the sums exceed the play count; top 1–100 genres as rows). `values[row][bucket]` dense, buckets ascending; `unmapped[bucket]` = plays without a group / without genres, in the metric's unit *(playlist ✓)* |
| `/api/genres/eras?level=group|broad&metric=streams\|playtime` | per calendar year (local): `total` of **mapped** listening, `shares { [groupKey]: 0..1 }` of it, `unmapped`; `groups` with totals; `eras` = runs of consecutive full years (≥ 10 % of the busiest year) with the same dominant group, with `peakYear`/`peakShare` *(playlist ✓)* |
| `/api/genres/artists?level=group|broad&group=<key>\|genre=<name>&limit=10&metric=streams\|playtime` | top artists (catalog names) of one group or one raw genre in the window, with their genres — for tooltips; 400 without `group`/`genre` *(playlist ✓)* |
| `/api/genres/groups` | the rule table (`key`, `label`, `parent`, `match` regex source) plus the `broad` parent list (stable colour order) with artists per group (global) and `ms`/`streams` in the window, the overrides count, and the same for `unmapped` *(playlist ✓)* |
| `/api/stats/artist?name=`, `/api/stats/unique-tracks`, `/api/stats/listen-time` | legacy endpoints, superseded by `summary` |

Responses are gzipped (>1 KB), and the heavy read endpoints (`stats/*`, `top/*`, `history/points`, `playlists`, `forgotten`, `wrapped/*`, `record/*`, `genres/*`) sit behind an in-memory response cache (`x-cache: hit`; key = path + sorted query) — aggregations over the ~200k-row play log take seconds on the Pi otherwise. TTL is 60 s, except `stats/*`, `top/*`, `record/*`, `genres/*` and `wrapped/*` over `range=all_time|ytd|last_year`, which stay cached for 15 min; the default all-time requests of the Record, Eras and Genres pages are prewarmed through the app 20 s after boot and every 14 min (`PREWARM_VIEW_URLS` in `server.ts` — extend it when a page's default request changes). SQLite runs in WAL mode with enlarged cache/mmap (`applySqlitePragmas`).

**Data version** (`src/lib/dataVersion.ts`): the all-time entries of those long-TTL paths and of `history/points` stay valid past their TTL — up to a 6 h safety cap — as long as the data has not changed since they were built; after a change they stay valid for one more TTL, so new plays still show up within the TTL and visitors never meet a cold gap. The version is a counter bumped after every in-process write the views depend on (poller: play insert and listened-time update; catalog: `Track`/`Artist` rows and genre groups) plus a probe of `PRAGMA data_version` every 30 s, which changes only when another process commits (`npm run enrich:catalog`, backfills, imports) — the server's own token refreshes and the nightly backup do not count. The view prewarm (every 14 min) and the points prewarm (every 4 min) therefore only rebuild entries that are missing, outdated or near the cap (journal: `view prewarm done … reason=…` vs. `view prewarm skipped (data unchanged)`; points rebuilds log `points prewarm done`); while nobody listens they do nothing. ytd and last_year move with the clock and keep the plain 15 min TTL. A new write path that changes what the views show must call `bumpDataVersion()` after it commits.

### Main artist

Whatever counts or ranks artists, or names the artist of an album, uses the **first artist of the track** from the catalog (`MAIN_ARTIST` with `JOIN_CATALOG` in `src/lib/mainArtist.ts`), the one the genres come from too. `Play.artistName` depends on the source ("Alan Walker, Hans Zimmer" from the poller, "Alan Walker" from the export), so grouping by it made every collaboration an artist of its own. Single songs still show the whole text. A play that is not in the catalog yet (up to 10 min for a new track) or that Spotify no longer knows falls back to its text. Albums of the same name are one row in `/api/top/albums`, with the artist that has the most plays of it.

The search is the other way round and finds a play by **every** artist of its track (`src/lib/trackArtists.ts`): in `/api/recently-played?q=` and, through `moreArtists`, in the listening cloud. The names an `import` row lacks come from the catalog and are shown too, so that a hit explains itself. The switch _Nur als erster Interpret_ next to the search field narrows it to the main artist, so the number of hits is that of the rankings.

### Info page

_Einstellungen → So funktioniert's_ explains the rules and limits behind the numbers. Its numbers come from `/api/info` (`src/routes/info.ts`), which passes on the exported constants themselves, so a changed constant shows there by itself. The sentences are in `frontend/src/i18n/de.ts` and `en.ts` (`rule.<id>.name`, `.value`, `.text`), which box has which rule is in `frontend/src/lib/info.ts`. **When a rule changes as such, not only its number, change its sentence too.** A test fails for a rule without a box and for a gap without a value. Paths, ports, deploys and commands do not belong on that page.

## Genres

Spotify only exposes genres **per artist**, through the `genres` field of `GET /artists` — a field
Spotify marks deprecated (it still answers today, but sparsely: some well-known artists come back
with `[]`). So the catalog fetches it once and **stores** it; nothing reads genres live.

- **Pipeline** (`src/catalog.ts`, `enrichCatalog`): distinct `Play.spotifyId` without a `Track` row →
  `GET /tracks?ids=` (50 per call) → distinct `Track.primaryArtistId` without an `Artist` row →
  `GET /artists?ids=` → `assignGroups()`. Secondary artists (`artistIds[1..]`) are fetched too,
  only for the search: they are not used for grouping and do not count in the coverage. Calls are paced at ~150 ms, HTTP 429
  honours `Retry-After` (max 5 tries). A play's genres are those of its track's **primary** artist.
- **Kept current by the server**: the poller queues the id of every inserted play whose track is not
  in the catalog yet (`pendingTrackIds`); `server.ts` drains that set every 10 min with the same code
  path, and runs a full catch-up 60 s after boot (cheap when nothing is missing). Failures are logged,
  never fatal. The script and the server share a lock file so they never fetch side by side.
- **Grouping** (`src/data/genreGroups.ts`): `GENRE_GROUPS` is an ordered list of
  `{ key, label, match: RegExp }` — the **first** rule whose regex matches **any** of the artist's
  genres wins, so specific rules go first and the catch-alls (`electronic|dance`, …) last.
  `ARTIST_OVERRIDES` maps artist **names** to a group key for artists whose Spotify genres are empty
  or misleading; an override always beats the rules. One group per artist, so the Eras shares add up
  to 100 % of mapped time.
- **Two levels**: every rule has a `parent` in `BROAD_GROUPS` (hardstyle, EDM & dance, techno & house,
  bass, hip hop, pop & Schlager, rock & indie, other). The stored `Artist.group` is always the detailed
  key; `?level=broad` on `over-time`, `eras` and `artists` maps it to the parent at query time, so
  switching levels needs no reassignment. Adding a group = one rule with a parent, then `--reassign`.
- **Tuning**: edit the rule table or the overrides, run `npm run enrich:catalog -- --reassign` (re-runs
  `groupForArtist` for every artist and rewrites `Artist.group`), and read the coverage report it
  prints — or `GET /api/genres/summary` — for the share of listened time that has a group plus the top
  unmapped genres and artists. Target: ≥ 85 % of all-time listening mapped. Only artists that are
  reachable through a `Track` row can be grouped; plays whose track Spotify no longer knows stay
  unmapped (`playsWithoutTrack` in the summary).

## Serving the frontend

The server also hosts the built dashboard: if `../frontend/dist` exists, it is
served under `/Spotify-Wrapped/` (matching the Vite base path) with an SPA
fallback for deep links, and `/` redirects there. Same origin, so no CORS
involved. Without a `dist` folder the server just logs a warning and serves
the API only.

### Behind the Home-Dashboard hub

On the home server (M3) the app is reached through the Home-Dashboard hub (port 22110), which
handles the login and forwards `/Spotify-Wrapped/*` to this server. The hub
rewrites `/Spotify-Wrapped/api/*` to `/api/*`, which is where the frontend
sends its requests (its build has the base path `/Spotify-Wrapped/`); the
backend routes stay at `/api/*`. Opened directly on port 3000 the pages load,
but without data.

The bind address is configurable via `HOST` (default `0.0.0.0`, LAN-wide).
On the server `.env` sets `HOST=127.0.0.1`: port 3000 is then only reachable
from the server itself (`curl http://127.0.0.1:3000/health` still works there),
and the app is reached only through the hub — by design, so nobody in the LAN
can bypass the hub login.

## Deployment (M3, systemd user unit)

Since 2026-11-22 the backend runs on the M3 as the systemd user unit
`spotify-wrapped` (before: Raspberry Pi with pm2). Deploy from the PC with the
hub repo's script, which builds backend and frontend here and runs `npm ci`,
`prisma generate` and `prisma migrate deploy` on the M3:

```bash
cd /d/Coding/Home-Dashboard && deploy/deploy.sh spotify
```

Layout on the M3 (details: `Home-Dashboard/docs/m3-setup.md`):

- code in `/srv/apps/Spotify-Wrapped` (`backend/`, `frontend/dist`), settings in
  `/srv/apps/Spotify-Wrapped/.env`; `backend/.env` is a symlink to it
- database `/srv/data/Spotify-Wrapped/spotify-wrapped.db`
  (`DATABASE_URL="file:/srv/data/Spotify-Wrapped/spotify-wrapped.db"`)
- `systemctl --user status|restart spotify-wrapped`, `journalctl --user -u spotify-wrapped -n 50`
- nightly backup at 03:15 by `/srv/ops/backup.sh`, pulled to the Pi at 04:00

`better-sqlite3` is pinned to 13 (with an `overrides` entry, since the Prisma
adapter still asks for 12): version 13 ships prebuilt N-API binaries, so the M3
(Node 26, no compiler installed) needs no build tools.

The SQLite file is the single source of truth — snapshot it with `sqlite3 <db> ".backup out.db"` (never plain-copy while the app is writing).
