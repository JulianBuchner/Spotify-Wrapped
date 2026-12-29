# Frontend

Vue 3 app that shows the play history recorded by the backend, in German and English. It follows the
shared design of the apps behind the hub: a sidebar app made from the repo `App-Design` (rules in its
`DESIGN.md`).

| Page            | Address          | Content                                                                                |
| --------------- | ---------------- | -------------------------------------------------------------------------------------- |
| Übersicht       | `/`              | key figures, development, time of day, weekday, discoveries, top 10, latest, forgotten |
| Zuletzt gehört  | `/recent`        | every play by day, search, loads more while scrolling, new plays once a minute         |
| Listening Cloud | `/cloud`         | every play as a dot: the date from left to right, the time of day from top to bottom   |
| Schallplatte    | `/record`        | one ring per day, top 10 artists, weekday and hour, skip rate, number 1 of each year   |
| Epochen         | `/eras`          | shares of the genre groups over time, new artists and top 10, earworms                 |
| Genres          | `/genres`        | when which genre was on, its artists, how much of the music has genres                 |
| Einstellungen   | `/einstellungen` | accent colour and language (per person, on the server), theme (per device)             |

Every page has a period and a playlist as filters, kept in the address.

## Develop

```bash
npm ci
cp .env.example .env   # port of the dev backend; the UI gets the next one
npm run dev            # http://127.0.0.1:5001/Spotify-Wrapped/
npm run build          # checks the types and builds dist/ for /Spotify-Wrapped/
```

Checks: `npm test`, `npm run typecheck`, `npm run lint`, `npx prettier --check .`

The dev server and the hub both turn `/Spotify-Wrapped/api/*` into `/api/*` of the backend.

## Shared and own files

`app-design.json` in the root of the repo names the shared parts and the commit of App-Design they are
from. **Shared files are not changed here**: a change goes into App-Design first and comes over with

```bash
node ~/dev/App-Design/skill/scripts/sync.ts ~/dev/Spotify-Wrapped          # what is different
node ~/dev/App-Design/skill/scripts/sync.ts ~/dev/Spotify-Wrapped update
```

Own files:

| Path                                                  | Content                                                        |
| ----------------------------------------------------- | -------------------------------------------------------------- |
| `shared/app.ts`, `shared/types.ts`                    | name of the app, answers of the API                            |
| `src/nav.ts`, `src/routes.ts`, `src/mark.ts`          | pages, navigation, mark (`npm run favicon`)                    |
| `src/i18n/de.ts`, `en.ts`                             | texts, the same keys in both                                   |
| `src/api/plays.ts`                                    | `useData`: loads the data of one box and keeps answers a while |
| `src/composables/usePlayFilter.ts`                    | period and playlist, what the API makes of them                |
| `src/composables/useSpotifyLogin.ts`                  | notice before and after the end of the Spotify login           |
| `src/lib/`                                            | steps of a time axis, times as text, colours of the genres     |
| `src/components/ListeningCloud.vue`, `RecordDisc.vue` | the two drawings made for more than 200,000 plays              |
| `src/components/`, `src/views/`                       | boxes and pages                                                |

## Easy to miss

- **`shown` of `useData`:** while a box loads, it still shows the old values. Their unit and the length of
  their steps are in `shown`, never read them from the filter: it is already ahead.
- **Period:** pass the name (`range=all_time`), not its days. The backend keeps the answers for
  `all_time` ready. An own period goes as two moments, so that its last day counts as a whole.
- **Genre groups** have a fixed colour each (`ORDER` in `src/lib/genres.ts`). A new group of the backend
  shows up in "Andere" until it is added there and in the texts.
- **Playtime in charts** is in hours, or the axis has odd numbers.
- **The cloud** draws its dots opaque on a second canvas and puts that on the page see-through. With
  see-through dots there were brighter stripes where two paths overlapped.
- **The disc** is dark in both themes: its canvases have `data-theme="dark"`.
