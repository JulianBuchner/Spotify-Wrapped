import { FastifyPluginAsync } from "fastify";
import { ENRICH_INTERVAL_MS } from "../catalog";
import { ARTIST_OVERRIDES, BROAD_GROUPS, GENRE_GROUPS } from "../data/genreGroups";
import { prisma } from "../db";
import { CACHE_LONG_TTL_MS, CACHE_TTL_MS } from "../lib/dataVersion";
import { FULL_PLAY_SLACK_MS } from "../lib/missedPlays";
import { MIN_PLAYED_MS } from "../lib/playRestart";
import { num } from "../lib/query";
import { GAP_AFTER_MS, lastPollAt, POLL_INTERVAL_MS } from "../poller";
import { getLoginStatus, LOGIN_LIFETIME_MS, RECENT_LIMIT } from "../spotify";
import { FULL_YEAR_SHARE } from "./genres";
import { POINTS_TTL_MS } from "./history";
import { FORGOTTEN_DAYS } from "./overview";
import { EARWORM_WINDOW_MS, SESSION_GAP_MS, SKIP_MS, WEAR_OUT_MIN_PLAYS } from "./record";

// ---------------------------------------------------------------------------
// /api/info: what the page "So funktioniert's" shows. The numbers in its rules
// come from the constants the code works with, so they cannot be out of date;
// the sentences around them are in the language files of the frontend. A rule
// that changes as such, not only its number, needs its sentence changed too.
// No paths, hosts or commands here: those are in the docs.
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;

/**
 * Before that day the plays came from Spotify's "recently played" list every 30 minutes, and
 * playedAt is the END of a play. A fact about the stored data, nothing computes with it.
 */
const START_TIMES_SINCE = "2026-05-29";

const RULES = {
  pollMs: POLL_INTERVAL_MS,
  restartAfterMs: MIN_PLAYED_MS,
  fullPlaySlackMs: FULL_PLAY_SLACK_MS,
  gapAfterMs: GAP_AFTER_MS,
  recentLimit: RECENT_LIMIT,
  loginDays: LOGIN_LIFETIME_MS / DAY_MS,
  skipMs: SKIP_MS,
  sessionGapMs: SESSION_GAP_MS,
  earwormDays: EARWORM_WINDOW_MS / DAY_MS,
  forgottenDays: FORGOTTEN_DAYS,
  wearOutMinPlays: WEAR_OUT_MIN_PLAYS,
  fullYearShare: FULL_YEAR_SHARE,
  genreGroups: GENRE_GROUPS.length,
  broadGroups: BROAD_GROUPS.length,
  artistOverrides: Object.keys(ARTIST_OVERRIDES).length,
  enrichMs: ENRICH_INTERVAL_MS,
  cacheMs: CACHE_TTL_MS,
  longCacheMs: CACHE_LONG_TTL_MS,
  pointsCacheMs: POINTS_TTL_MS,
  startTimesSince: START_TIMES_SINCE,
};

/** Recording counts as stopped after this many polls without an answer, and a minute at least. */
const MISSED_POLLS = 4;
const isRunning = (last: Date | null) =>
  last !== null && Date.now() - last.getTime() <= Math.max(MISSED_POLLS * POLL_INTERVAL_MS, 60_000);

const infoRoutes: FastifyPluginAsync = async (app) => {
  app.get("/api/info", async () => {
    const [login, sources, playlists, lastPlay, recovered] = await Promise.all([
      getLoginStatus(),
      prisma.$queryRaw<Array<any>>`
        SELECT "source", COUNT(*) AS plays, MIN("playedAt") AS first, MAX("playedAt") AS last
        FROM "Play" GROUP BY "source"`,
      prisma.$queryRaw<Array<any>>`
        SELECT MIN("playedAt") AS first FROM "Play" WHERE "contextType" = 'playlist'`,
      prisma.play.findFirst({
        orderBy: { playedAt: "desc" },
        select: { playedAt: true, trackName: true, artistName: true },
      }),
      // The plays of one gap are stored together, so they share the day they were stored on.
      prisma.$queryRaw<Array<any>>`
        SELECT date("createdAt", 'localtime') AS day, COUNT(*) AS plays
        FROM "Play" WHERE "source" = 'recent' GROUP BY day ORDER BY day DESC LIMIT 1`,
    ]);
    const last = lastPollAt();
    return {
      data: {
        rules: RULES,
        status: {
          recording: isRunning(last) && !login.loginExpired,
          lastPollAt: last,
          lastPlay,
          recovered: recovered[0] ? { day: recovered[0].day, plays: num(recovered[0].plays) } : null,
          login,
        },
        sources: Object.fromEntries(
          sources.map((r) => [r.source, { plays: num(r.plays), first: new Date(r.first), last: new Date(r.last) }])
        ),
        playlistsSince: playlists[0]?.first ? new Date(playlists[0].first) : null,
      },
    };
  });
};

export default infoRoutes;
