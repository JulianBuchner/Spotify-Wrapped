/**
 * Picks the plays that were not recorded while the poller could not poll (expired login, server
 * down, no network) out of Spotify's "recently played" list. That list holds the last 50 plays
 * of at least ~30 s with the time each one ENDED, but not how long it was listened to.
 */

/** Shortest listen Spotify lists: anything ending sooner after the last recorded play is that play. */
const MIN_LISTED_MS = 30_000;
/**
 * A play whose last seen progress got this close to the end of the track counts as played to the end:
 * the last poll before the next track lands up to one poll interval short. Also for the poller.
 */
export const FULL_PLAY_SLACK_MS = 20_000;

export interface RecentPlay {
  uri: string;
  endMs: number;
  trackDurationMs: number;
}

/** The newest play in the DB when the gap was noticed. */
export interface LastRecordedPlay {
  uri: string;
  startMs: number;
  listenedMs: number;
  /** null for imported rows */
  trackDurationMs: number | null;
}

export type MissedPlay<T> = T & { startMs: number; listenedMs: number };

/** Plays of `recent` that ended after the last recorded play and up to `gapEndMs`, oldest first. */
export function missedPlays<T extends RecentPlay>(
  recent: T[],
  last: LastRecordedPlay,
  gapEndMs: number
): MissedPlay<T>[] {
  const recordedUntil = last.startMs + last.listenedMs;
  const cutOff = last.trackDurationMs !== null && last.listenedMs < last.trackDurationMs - FULL_PLAY_SLACK_MS;
  const sorted = [...recent].sort((a, b) => a.endMs - b.endMs);
  const candidates = sorted.filter((p) => p.endMs > recordedUntil + MIN_LISTED_MS && p.endMs <= gapEndMs);

  // Recording stopped in the middle of a track: its end is listed, but the play is in the DB.
  if (cutOff && candidates[0]?.uri === last.uri) candidates.shift();

  return candidates.map((play) => {
    // It can't have been listened to for longer than the time since the play before it ended.
    const before = sorted[sorted.indexOf(play) - 1];
    const available = play.endMs - Math.max(before?.endMs ?? 0, recordedUntil);
    const complete = available >= play.trackDurationMs - FULL_PLAY_SLACK_MS;
    const listenedMs = complete ? play.trackDurationMs : Math.max(0, available);
    return { ...play, startMs: play.endMs - listenedMs, listenedMs };
  });
}
