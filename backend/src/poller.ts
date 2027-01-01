import { prisma } from "./db";
import { pendingTrackIds } from "./catalog";
import { bumpDataVersion } from "./lib/dataVersion";
import { FULL_PLAY_SLACK_MS, missedPlays, type LastRecordedPlay } from "./lib/missedPlays";
import { reachedBeforeRestartMs, startedOver } from "./lib/playRestart";
import {
  ensureAccessToken,
  fetchCurrentlyPlaying,
  fetchPlaylistName,
  fetchRecentlyPlayed,
  LoginExpiredError,
  type PlayedTrack,
  type PlayingContext,
} from "./spotify";

/** How often server.ts calls pollAllUsersOnce(). The .env is loaded by then (./spotify). */
export const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_SECONDS ?? "15") * 1000;

// In-memory dedupe so we don't hit the DB every 15s for the same track. `playId` is the row
// the current play is written to, so its listened time can grow with every poll.
// `lastPolledAt` (local clock) is the last poll of this account, playing or not, and
// `lastPollPlaying` whether that poll saw the track playing.
const lastSeenByAccount = new Map<
  string,
  {
    uri: string;
    startMs: bigint;
    lastProgressMs: number | null;
    lastTimestampMs: number;
    lastPolledAt: number;
    lastPollPlaying: boolean;
    playId: string | null;
    trackDurationMs: number;
  }
>();

// Gap recovery: when polling works again after a longer break (or for the first time since boot),
// the plays missed meanwhile are taken from Spotify's "recently played" list.
export const GAP_AFTER_MS = 5 * 60_000;
const MAX_RECOVERY_TRIES = 10;
const lastPollOkByAccount = new Map<string, number>();
/** Last answer from Spotify, playing or not; null = none since boot. With several accounts the oldest. */
export function lastPollAt(): Date | null {
  return lastPollOkByAccount.size ? new Date(Math.min(...lastPollOkByAccount.values())) : null;
}
const openGaps = new Map<string, { last: LastRecordedPlay; endMs: number; tries: number }>();

// Playlist-name cache so we don't call /playlists/{id} on every insert.
// Successful lookups live long (renames are rare); failed ones retry sooner.
const NAME_TTL_MS = 24 * 60 * 60 * 1000;
const NAME_NEGATIVE_TTL_MS = 60 * 60 * 1000;
const playlistNameCache = new Map<string, { name: string | null; fetchedAt: number }>();

/** "spotify:playlist:3cEYpjA9oz9GiPac4AsH4n" -> "3cEYpjA9oz9GiPac4AsH4n" */
function playlistIdFromUri(uri: string): string | null {
  const parts = uri.split(":");
  return parts[0] === "spotify" && parts[1] === "playlist" && parts[2] ? parts[2] : null;
}

async function resolvePlaylistName(accessToken: string, uri: string): Promise<string | null> {
  const id = playlistIdFromUri(uri);
  if (!id) return null;

  const cached = playlistNameCache.get(id);
  if (cached) {
    const ttl = cached.name === null ? NAME_NEGATIVE_TTL_MS : NAME_TTL_MS;
    if (Date.now() - cached.fetchedAt < ttl) return cached.name;
  }

  try {
    const name = await fetchPlaylistName(accessToken, id);
    playlistNameCache.set(id, { name, fetchedAt: Date.now() });
    return name;
  } catch (err) {
    // Network/5xx errors: don't fail the play insert over a display name.
    console.error(`[poller] Failed to resolve playlist name for ${uri}`, err);
    return cached?.name ?? null;
  }
}

/** Listened time to store for a play seen at `progressMs`; snaps to the full track when `final` and close to the end. */
function listenedMs(progressMs: number, trackDurationMs: number, final: boolean): number {
  if (final && progressMs >= trackDurationMs - FULL_PLAY_SLACK_MS) return trackDurationMs;
  return Math.max(0, Math.min(progressMs, trackDurationMs));
}

/** Raise the play's listened time; never lowers it (a restart is a new row, not a rewind). */
async function recordProgress(playId: string, progressMs: number, trackDurationMs: number, final: boolean) {
  const ms = listenedMs(progressMs, trackDurationMs, final);
  try {
    const res = await prisma.play.updateMany({
      where: { id: playId, durationMs: { lt: ms } },
      data: { durationMs: ms },
    });
    // Only a real change counts: while idle this runs every poll and matches nothing.
    if (res.count > 0) bumpDataVersion();
  } catch (err) {
    console.error(`[poller] Failed to update listened time for play ${playId}`, err);
  }
}

export async function pollAllUsersOnce() {
  const accounts = await prisma.spotifyAccount.findMany();

  if (accounts.length === 0) {
    console.log("[poller] No Spotify accounts found. Run: npm run connect");
    return;
  }

  for (const account of accounts) {
    try {
      await pollOneAccount(account.id);
    } catch (err) {
      if (err instanceof LoginExpiredError) continue; // already logged, and shown in the dashboard
      console.error(`[poller] Error polling account ${account.id}`, err);
    }
  }
}

/** The Play columns that come from the track and its playback context. */
async function trackColumns(accessToken: string, track: PlayedTrack, context: PlayingContext | null) {
  return {
    spotifyUri: track.uri,
    spotifyId: track.id ?? null,
    trackName: track.name,
    artistName: track.artists.map((a) => a.name).join(", "),
    albumName: track.album?.name ?? null,
    trackDurationMs: track.duration_ms,
    contextType: context?.type ?? null,
    contextUri: context?.uri ?? null,
    playlistName: context?.type === "playlist" ? await resolvePlaylistName(accessToken, context.uri) : null,
  };
}

/**
 * Genre catalog: a track we have no metadata for yet is picked up by the server's 10-minute
 * enrichment timer (see catalog.ts). Never blocks the insert.
 */
async function queueForCatalog(trackId: string | null | undefined) {
  if (!trackId) return;
  try {
    const known = await prisma.track.findUnique({ where: { spotifyId: trackId }, select: { spotifyId: true } });
    if (!known) pendingTrackIds.add(trackId);
  } catch (err) {
    console.error(`[poller] Failed to check catalog for track ${trackId}`, err);
  }
}

/** Called after every successful poll, before its play is stored: opens a gap if there was one. */
async function noticeGap(accountId: string, userId: string, now: number) {
  const lastOk = lastPollOkByAccount.get(accountId);
  if (lastOk === undefined || now - lastOk > GAP_AFTER_MS) {
    const last = await prisma.play.findFirst({ where: { userId }, orderBy: { playedAt: "desc" } });
    // An empty DB has no gap; its history comes from the export.
    if (last) {
      openGaps.set(accountId, {
        last: {
          uri: last.spotifyUri,
          startMs: last.playedAt.getTime(),
          listenedMs: last.durationMs,
          trackDurationMs: last.trackDurationMs,
        },
        endMs: now,
        tries: 0,
      });
    }
  }
  lastPollOkByAccount.set(accountId, now);
}

/** Stores the plays of an open gap as source "recent". A failure is retried on the next polls. */
async function recoverGap(accountId: string, userId: string, accessToken: string) {
  const gap = openGaps.get(accountId);
  if (!gap) return;
  openGaps.delete(accountId); // a second poll running meanwhile must not store them too
  try {
    const recent = await fetchRecentlyPlayed(accessToken);
    const plays = missedPlays(
      recent.map((r) => ({ ...r, uri: r.track.uri, trackDurationMs: r.track.duration_ms })),
      gap.last,
      gap.endMs
    );
    if (plays.length === 0) return;

    for (const p of plays) {
      const key = { userId, playedAt: new Date(p.startMs), spotifyUri: p.uri };
      const row = { ...key, ...(await trackColumns(accessToken, p.track, p.context)), durationMs: p.listenedMs, source: "recent" };
      // upsert: a retry after a failure halfway must not trip over the rows already stored
      await prisma.play.upsert({ where: { userId_playedAt_spotifyUri: key }, create: row, update: {} });
      await queueForCatalog(p.track.id);
    }
    bumpDataVersion();

    const recordedUntil = gap.last.startMs + gap.last.listenedMs;
    const reachesBack = recent.some((r) => r.endMs <= recordedUntil + 60_000);
    console.log(
      `[poller] userId=${userId} recovered ${plays.length} missed plays since ${new Date(plays[0]!.startMs).toISOString()}` +
        (reachesBack ? "" : `; anything between ${new Date(recordedUntil).toISOString()} and then is only in Spotify's data export`)
    );
  } catch (err) {
    const tries = gap.tries + 1;
    if (tries < MAX_RECOVERY_TRIES) openGaps.set(accountId, { ...gap, tries });
    console.error(`[poller] Failed to recover missed plays (try ${tries} of ${MAX_RECOVERY_TRIES})`, err);
  }
}

async function pollOneAccount(accountId: string) {
  const account = await prisma.spotifyAccount.findUnique({ where: { id: accountId } });
  if (!account) return;

  const accessToken = await ensureAccessToken(account);

  const playing = await fetchCurrentlyPlaying(accessToken);
  const now = Date.now();
  await noticeGap(accountId, account.userId, now);
  await recoverGap(accountId, account.userId, accessToken);
  const prev = lastSeenByAccount.get(accountId);

  if (!playing || !playing.isPlaying || playing.type !== "track" || !playing.item?.uri) {
    // Nothing (or something that isn't a track) playing. The play we were following may have
    // run to its end since the last poll, so let it count as complete if it got close enough.
    // The entry stays: a paused track that resumes keeps writing to the same row. The poll
    // time moves on, so a pause never looks like playing time to the restart check.
    if (prev) {
      lastSeenByAccount.set(accountId, { ...prev, lastPolledAt: now, lastPollPlaying: false });
      if (prev.playId && prev.lastProgressMs !== null) {
        await recordProgress(prev.playId, prev.lastProgressMs, prev.trackDurationMs, true);
      }
    }
    return;
  }

  const track = playing.item;

  const progressMs = playing.progressMs ?? null;
  const timestampMs = playing.timestampMs;
  // Estimated track start time (ms epoch), from the local clock: Spotify's `timestamp` is the
  // last playback state change, not the fetch time (and may not move on a repeat-one loop).
  const startMs = BigInt(now - (progressMs ?? 0));

  // Where the previous play ended, for its final listened time.
  let prevEndMs = prev?.lastProgressMs ?? null;
  // The same track started over while we were watching: the previous row is a different play.
  let restarted = false;

  // If we're still on the same track, rely on progress to detect restarts (repeat-one loops,
  // "previous") and avoid duplicates caused by timestamp/progress jitter.
  if (prev && prev.uri === track.uri) {
    if (progressMs === null) {
      lastSeenByAccount.set(accountId, {
        ...prev,
        lastTimestampMs: timestampMs,
        lastPolledAt: now,
        lastPollPlaying: true,
      });
      return;
    }

    const prevProgress = prev.lastProgressMs;
    const msSinceLastPoll = now - prev.lastPolledAt;
    if (prevProgress === null || !startedOver(prevProgress, progressMs, msSinceLastPoll, prev.trackDurationMs)) {
      lastSeenByAccount.set(accountId, {
        ...prev,
        lastProgressMs: progressMs,
        lastTimestampMs: timestampMs,
        lastPolledAt: now,
        lastPollPlaying: true,
      });
      if (prev.playId && (prevProgress === null || progressMs > prevProgress)) {
        await recordProgress(prev.playId, progressMs, prev.trackDurationMs, false);
      }
      return;
    }

    // Started over: the previous run got further than its last poll showed, unless that poll
    // found it paused (no playing time to add then).
    restarted = true;
    if (prev.lastPollPlaying) prevEndMs = reachedBeforeRestartMs(prevProgress, progressMs, msSinceLastPoll);
  }

  // A different track, or the same one started over: the previous play is over.
  if (prev?.playId && prevEndMs !== null) {
    await recordProgress(prev.playId, prevEndMs, prev.trackDurationMs, true);
  }

  // Update in-memory "last seen" immediately (so we don't reprocess during DB work)
  const trackDurationMs = track.duration_ms;
  lastSeenByAccount.set(accountId, {
    uri: track.uri,
    startMs,
    lastProgressMs: progressMs,
    lastTimestampMs: timestampMs,
    lastPolledAt: now,
    lastPollPlaying: true,
    playId: null,
    trackDurationMs,
  });

  // Prevent duplicates across process restarts: check whether we already have this URI inserted
  // around that start time (+/- 60s, at most half the track). Skipped after a restart we saw
  // ourselves, which may begin less than 60 s after the play it ends ("previous" at 0:40).
  const window = BigInt(Math.min(60_000, Math.floor(trackDurationMs / 2)));
  const startLower = new Date(Number(startMs - window));
  const startUpper = new Date(Number(startMs + window));

  const existing = restarted
    ? null
    : await prisma.play.findFirst({
        where: {
          userId: account.userId,
          spotifyUri: track.uri,
          playedAt: { gte: startLower, lte: startUpper },
        },
        select: { id: true },
      });

  if (existing) {
    // Recorded before a process restart: keep extending that row's listened time.
    const seen = lastSeenByAccount.get(accountId);
    if (seen && seen.uri === track.uri) lastSeenByAccount.set(accountId, { ...seen, playId: existing.id });
    if (progressMs !== null) await recordProgress(existing.id, progressMs, trackDurationMs, false);
    return;
  }

  const playedAt = new Date(Number(startMs));
  const context = playing.context;
  const columns = await trackColumns(accessToken, track, context);

  const created = await prisma.play.create({
    data: {
      ...columns,
      userId: account.userId,
      playedAt,
      durationMs: listenedMs(progressMs ?? 0, trackDurationMs, false),
      source: "api",
    },
    select: { id: true },
  });
  bumpDataVersion(); // response caches: the all-time views changed

  // Later polls of this track extend the row's listened time. Only if we are still on it:
  // the entry may already belong to the next track if the DB work took a while.
  const seen = lastSeenByAccount.get(accountId);
  if (seen && seen.uri === track.uri && seen.startMs === startMs) {
    lastSeenByAccount.set(accountId, { ...seen, playId: created.id });
  }

  await queueForCatalog(track.id);

  // Optional: reuse lastAfterMs as "last inserted start time" (not required, but harmless)
  await prisma.spotifyAccount.update({
    where: { id: account.id },
    data: { lastAfterMs: startMs },
  });

  // Log only when something is inserted
  const fromInfo = context ? ` [${context.type}${columns.playlistName ? `: ${columns.playlistName}` : ""}]` : "";
  console.log(
    `[poller] userId=${account.userId} @ ${playedAt.toISOString()} inserted: "${track.name}" - ${columns.artistName}${fromInfo}`
  );
}
