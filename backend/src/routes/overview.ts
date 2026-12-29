import { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import {
  buildPlayedAtFilter,
  localDate,
  playedAtConditions,
  whereClause,
} from "../lib/dateFilter";
import {
  parseLimit,
  parseOffset,
  parseSort,
  parseOrder,
  likeCondition,
  num,
  playlistCondition,
} from "../lib/query";

/** Latest recorded name for the grouped playlist (playlists get renamed). */
const LATEST_PLAYLIST_NAME = Prisma.sql`(
  SELECT p2."playlistName" FROM "Play" p2
  WHERE p2."contextUri" = "Play"."contextUri" AND p2."playlistName" IS NOT NULL
  ORDER BY p2."playedAt" DESC LIMIT 1
)`;

/**
 * How many plays match on each day of these rows (newest first), as { "YYYY-MM-DD": count }. Whole
 * days: the first one may have begun on the page before, the last one may go on with the next.
 */
async function playsPerDay(where: Prisma.PlayWhereInput, rows: Array<{ playedAt: Date }>) {
  const days: Record<string, number> = {};
  if (!rows.length) return days;
  const from = new Date(rows[rows.length - 1].playedAt);
  from.setHours(0, 0, 0, 0);
  const to = new Date(rows[0].playedAt);
  to.setHours(23, 59, 59, 999);
  const plays = await prisma.play.findMany({
    where: { AND: [where, { playedAt: { gte: from, lte: to } }] },
    select: { playedAt: true },
  });
  for (const { playedAt } of plays) {
    const day = localDate(playedAt.getTime());
    days[day] = (days[day] ?? 0) + 1;
  }
  return days;
}

/** Paging cursor of /api/recently-played: "<playedAt ISO>~<id>" of the last row sent. */
function encodeRecentCursor(row: { playedAt: Date; id: string }): string {
  return `${row.playedAt.toISOString()}~${row.id}`;
}

function decodeRecentCursor(s: string): { playedAt: Date; id: string } | null {
  const sep = s.indexOf("~");
  if (sep <= 0) return null;
  const playedAt = new Date(s.slice(0, sep));
  const id = s.slice(sep + 1);
  if (Number.isNaN(playedAt.getTime()) || !id) return null;
  return { playedAt, id };
}

const overviewRoutes: FastifyPluginAsync = async (app) => {
  // Top songs / artists / albums / playlists, filtered by date, sortable by streams|playtime.
  app.get("/api/top/:entity", async (request, reply) => {
    const { entity } = request.params as { entity: string };
    if (!["songs", "artists", "albums", "playlists"].includes(entity)) {
      return reply
        .status(400)
        .send({ error: "entity must be one of: songs, artists, albums, playlists" });
    }

    const query = request.query as Record<string, unknown>;
    const { from, to, error } = buildPlayedAtFilter(query);
    if (error) return reply.status(400).send({ error });

    const sort = parseSort(query);
    const order = parseOrder(query);
    const limit = parseLimit(query);
    const offset = parseOffset(query);
    const q = typeof query.q === "string" ? query.q.trim() : "";

    const groupCol =
      entity === "songs"
        ? "spotifyUri"
        : entity === "artists"
          ? "artistName"
          : entity === "albums"
            ? "albumName"
            : "contextUri";
    const searchCol =
      entity === "artists"
        ? "artistName"
        : entity === "albums"
          ? "albumName"
          : entity === "playlists"
            ? "playlistName"
            : "trackName";

    const conditions = playedAtConditions(from, to);
    if (q) conditions.push(likeCondition(searchCol, q));
    if (entity === "playlists") {
      conditions.push(Prisma.sql`("contextType" = 'playlist' AND "contextUri" IS NOT NULL)`);
    } else {
      // Optional ?playlist= narrows songs/artists/albums to plays from that playlist.
      const pl = playlistCondition(query);
      if (pl) conditions.push(pl);
    }
    const where = whereClause(conditions);

    const orderExpr =
      sort === "playtime" ? Prisma.sql`SUM("durationMs")` : Prisma.sql`COUNT(*)`;
    const dir = Prisma.raw(order);

    // The distinct-group count costs a second full aggregation — callers that
    // don't paginate (the dashboard) skip it with ?total=0.
    let total: number | null = null;
    if (query.total !== "0") {
      const totalRows = await prisma.$queryRaw<Array<{ total: number | bigint }>>`
        SELECT COUNT(*) AS total FROM (
          SELECT 1 FROM "Play" ${where} GROUP BY ${Prisma.raw(`"${groupCol}"`)}
        )`;
      total = num(totalRows[0]?.total);
    }

    let data: unknown[];
    if (entity === "songs") {
      const rows = await prisma.$queryRaw<Array<any>>`
        SELECT "spotifyUri" AS spotifyUri, "trackName" AS trackName,
               "artistName" AS artistName, "albumName" AS albumName,
               COUNT(*) AS streams, SUM("durationMs") AS playtimeMs
        FROM "Play" ${where}
        GROUP BY "spotifyUri"
        ORDER BY ${orderExpr} ${dir}
        LIMIT ${limit} OFFSET ${offset}`;
      data = rows.map((r) => ({
        spotifyUri: r.spotifyUri,
        trackName: r.trackName,
        artistName: r.artistName,
        albumName: r.albumName,
        streams: num(r.streams),
        playtimeMs: num(r.playtimeMs),
      }));
    } else if (entity === "artists") {
      const rows = await prisma.$queryRaw<Array<any>>`
        SELECT "artistName" AS artistName, COUNT(*) AS streams, SUM("durationMs") AS playtimeMs
        FROM "Play" ${where}
        GROUP BY "artistName"
        ORDER BY ${orderExpr} ${dir}
        LIMIT ${limit} OFFSET ${offset}`;
      data = rows.map((r) => ({
        artistName: r.artistName,
        streams: num(r.streams),
        playtimeMs: num(r.playtimeMs),
      }));
    } else if (entity === "albums") {
      const rows = await prisma.$queryRaw<Array<any>>`
        SELECT "albumName" AS albumName, "artistName" AS artistName,
               COUNT(*) AS streams, SUM("durationMs") AS playtimeMs
        FROM "Play" ${where}
        GROUP BY "albumName"
        ORDER BY ${orderExpr} ${dir}
        LIMIT ${limit} OFFSET ${offset}`;
      data = rows.map((r) => ({
        albumName: r.albumName,
        artistName: r.artistName,
        streams: num(r.streams),
        playtimeMs: num(r.playtimeMs),
      }));
    } else {
      const rows = await prisma.$queryRaw<Array<any>>`
        SELECT "contextUri" AS playlistUri, ${LATEST_PLAYLIST_NAME} AS playlistName,
               COUNT(*) AS streams, SUM("durationMs") AS playtimeMs
        FROM "Play" ${where}
        GROUP BY "contextUri"
        ORDER BY ${orderExpr} ${dir}
        LIMIT ${limit} OFFSET ${offset}`;
      data = rows.map((r) => ({
        playlistUri: r.playlistUri,
        playlistName: r.playlistName ?? null,
        streams: num(r.streams),
        playtimeMs: num(r.playtimeMs),
      }));
    }

    return { data, meta: { total, limit, offset } };
  });

  // Distinct playlists seen in the play log (for filter dropdowns), most-played
  // first. Honors the same date-window params as the stats endpoints so the
  // dropdown only offers playlists actually played in the selected timeframe.
  app.get("/api/playlists", async (request, reply) => {
    const query = request.query as Record<string, unknown>;
    const { from, to, error } = buildPlayedAtFilter(query);
    if (error) return reply.status(400).send({ error });
    const limit = parseLimit(query, 100, 500);
    const conditions = playedAtConditions(from, to);
    conditions.push(Prisma.sql`("contextType" = 'playlist' AND "contextUri" IS NOT NULL)`);
    const rows = await prisma.$queryRaw<Array<any>>`
      SELECT "contextUri" AS playlistUri, ${LATEST_PLAYLIST_NAME} AS playlistName,
             COUNT(*) AS streams
      FROM "Play"
      ${whereClause(conditions)}
      GROUP BY "contextUri"
      ORDER BY streams DESC
      LIMIT ${limit}`;
    return {
      data: rows.map((r) => ({
        playlistUri: r.playlistUri,
        playlistName: r.playlistName ?? null,
        streams: num(r.streams),
      })),
    };
  });

  // Most recent plays, newest first, one page at a time.
  //   ?limit=       page size (default 20, max 200)
  //   ?cursor=      `nextCursor` of the previous page: continues below its last row
  //   ?range|date|from|to, ?playlist=, ?q=   same filters as the other routes;
  //                 q matches track, artist or album (case-insensitive substring)
  // Pages by (playedAt, id) instead of an offset: stays fast deep in the
  // history (index on playedAt) and doesn't shift when new plays arrive.
  // The id breaks ties, a few plays share their playedAt. `total` (all rows
  // matching the filters) only comes with the first page, `days` has the count of
  // every day on the page (all its matching plays, not only those sent).
  app.get("/api/recently-played", async (request, reply) => {
    const query = request.query as Record<string, unknown>;
    const limit = parseLimit(query, 20, 200);
    const { filter, error } = buildPlayedAtFilter(query);
    if (error) return reply.status(400).send({ error });

    const conditions: Prisma.PlayWhereInput[] = [filter];
    const playlist = typeof query.playlist === "string" ? query.playlist.trim() : "";
    if (playlist) conditions.push({ contextType: "playlist", contextUri: playlist });
    const q = typeof query.q === "string" ? query.q.trim().slice(0, 200) : "";
    if (q) {
      conditions.push({
        OR: [
          { trackName: { contains: q } },
          { artistName: { contains: q } },
          { albumName: { contains: q } },
        ],
      });
    }
    const where: Prisma.PlayWhereInput = { AND: conditions };

    let after: Prisma.PlayWhereInput | null = null;
    if (typeof query.cursor === "string" && query.cursor) {
      const cursor = decodeRecentCursor(query.cursor);
      if (!cursor) return reply.status(400).send({ error: "Invalid cursor" });
      // (playedAt, id) < cursor. The plain `playedAt <=` bound lets SQLite seek
      // into the playedAt index; with the OR alone it walks down from the newest row.
      after = {
        playedAt: { lte: cursor.playedAt },
        OR: [{ playedAt: { lt: cursor.playedAt } }, { id: { lt: cursor.id } }],
      };
    }

    // One extra row tells whether another page follows.
    const [rows, total] = await Promise.all([
      prisma.play.findMany({
        where: after ? { AND: [where, after] } : where,
        orderBy: [{ playedAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        select: {
          id: true,
          playedAt: true,
          spotifyUri: true,
          trackName: true,
          artistName: true,
          albumName: true,
          contextType: true,
          playlistName: true,
        },
      }),
      after ? Promise.resolve(undefined) : prisma.play.count({ where }),
    ]);
    const data = rows.slice(0, limit);
    const last = data[data.length - 1];
    const nextCursor = rows.length > limit && last ? encodeRecentCursor(last) : null;
    const days = await playsPerDay(where, data);
    return { data, nextCursor, days, ...(total === undefined ? {} : { total }) };
  });

  // "Forgotten": high historic plays, but nothing inside the current window.
  app.get("/api/forgotten", async (request, reply) => {
    const query = request.query as Record<string, unknown>;
    const { from, error } = buildPlayedAtFilter(query);
    if (error) return reply.status(400).send({ error });
    const boundary = from ?? new Date(Date.now() - 30 * 86_400_000);
    const limit = parseLimit(query, 20, 100);

    const rows = await prisma.$queryRaw<Array<any>>`
      SELECT "spotifyUri" AS spotifyUri, "trackName" AS trackName, "artistName" AS artistName,
             COUNT(*) AS historicStreams, MAX("playedAt") AS lastPlayedAt
      FROM "Play"
      GROUP BY "spotifyUri"
      HAVING MAX("playedAt") < ${boundary}
      ORDER BY historicStreams DESC
      LIMIT 200`;

    const nowMs = Date.now();
    const scored = rows.map((r) => {
      const daysSinceLast = Math.max(
        0,
        Math.floor((nowMs - new Date(r.lastPlayedAt).getTime()) / 86_400_000)
      );
      const historicStreams = num(r.historicStreams);
      return {
        spotifyUri: r.spotifyUri,
        trackName: r.trackName,
        artistName: r.artistName,
        historicStreams,
        lastPlayedAt: r.lastPlayedAt,
        daysSinceLast,
        score: historicStreams / (daysSinceLast + 1),
      };
    });
    scored.sort((a, b) => b.score - a.score);
    return { data: scored.slice(0, limit) };
  });
};

export default overviewRoutes;
