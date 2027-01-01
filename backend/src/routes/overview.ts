import { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import {
  buildPlayedAtFilter,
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
import { JOIN_CATALOG, MAIN_ARTIST } from "../lib/mainArtist";
import { anyArtistCondition, artistsOfTracks, furtherArtists } from "../lib/trackArtists";

/** "Forgotten" starts after this many days without a play. */
export const FORGOTTEN_DAYS = 30;

/** Latest recorded name for the grouped playlist (playlists get renamed). */
const LATEST_PLAYLIST_NAME = Prisma.sql`(
  SELECT p2."playlistName" FROM "Play" p2
  WHERE p2."contextUri" = p."contextUri" AND p2."playlistName" IS NOT NULL
  ORDER BY p2."playedAt" DESC LIMIT 1
)`;

/**
 * How many plays match on each day of these rows (newest first), as { "YYYY-MM-DD": count }. Whole
 * days: the first one may have begun on the page before, the last one may go on with the next.
 */
async function playsPerDay(source: Prisma.Sql, conditions: Prisma.Sql[], rows: Array<{ playedAt: Date }>) {
  if (!rows.length) return {};
  const from = new Date(rows[rows.length - 1].playedAt);
  from.setHours(0, 0, 0, 0);
  const to = new Date(rows[0].playedAt);
  to.setHours(23, 59, 59, 999);
  const days = await prisma.$queryRaw<Array<{ day: string; plays: number | bigint }>>`
    SELECT date(p."playedAt", 'localtime') AS day, COUNT(*) AS plays
    FROM ${source} ${whereClause([...conditions, ...playedAtConditions(from, to)])}
    GROUP BY day`;
  return Object.fromEntries(days.map(({ day, plays }) => [day, num(plays)]));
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

    const groupExpr =
      entity === "songs"
        ? Prisma.sql`p."spotifyUri"`
        : entity === "artists"
          ? MAIN_ARTIST
          : entity === "albums"
            ? Prisma.sql`p."albumName"`
            : Prisma.sql`p."contextUri"`;
    const searchCol =
      entity === "artists"
        ? MAIN_ARTIST
        : entity === "albums"
          ? Prisma.sql`p."albumName"`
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
      sort === "playtime" ? Prisma.sql`SUM(p."durationMs")` : Prisma.sql`COUNT(*)`;
    const dir = Prisma.raw(order);

    // The distinct-group count costs a second full aggregation — callers that
    // don't paginate (the dashboard) skip it with ?total=0.
    let total: number | null = null;
    if (query.total !== "0") {
      const totalRows = await prisma.$queryRaw<Array<{ total: number | bigint }>>`
        SELECT COUNT(*) AS total FROM (
          SELECT 1 FROM "Play" p ${entity === "artists" ? JOIN_CATALOG : Prisma.empty} ${where}
          GROUP BY ${groupExpr}
        )`;
      total = num(totalRows[0]?.total);
    }

    let data: unknown[];
    if (entity === "songs") {
      const rows = await prisma.$queryRaw<Array<any>>`
        SELECT "spotifyUri" AS spotifyUri, "trackName" AS trackName,
               "artistName" AS artistName, "albumName" AS albumName,
               COUNT(*) AS streams, SUM("durationMs") AS playtimeMs
        FROM "Play" p ${where}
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
        SELECT ${MAIN_ARTIST} AS artist, COUNT(*) AS streams, SUM(p."durationMs") AS playtimeMs
        FROM "Play" p ${JOIN_CATALOG} ${where}
        GROUP BY artist
        ORDER BY ${orderExpr} ${dir}
        LIMIT ${limit} OFFSET ${offset}`;
      data = rows.map((r) => ({
        artistName: r.artist,
        streams: num(r.streams),
        playtimeMs: num(r.playtimeMs),
      }));
    } else if (entity === "albums") {
      // Albums of the same name are one row. Its artist is the one with the most plays: beside a
      // single MAX(), SQLite takes the other columns from the row with the maximum.
      const rows = await prisma.$queryRaw<Array<any>>`
        WITH perArtist AS (
          SELECT p."albumName" AS albumName, ${MAIN_ARTIST} AS artist,
                 COUNT(*) AS n, SUM(p."durationMs") AS ms
          FROM "Play" p ${JOIN_CATALOG} ${where}
          GROUP BY p."albumName", artist
        )
        SELECT albumName, artist, MAX(n) AS most, SUM(n) AS streams, SUM(ms) AS playtimeMs
        FROM perArtist
        GROUP BY albumName
        ORDER BY ${Prisma.raw(sort === "playtime" ? "playtimeMs" : "streams")} ${dir}
        LIMIT ${limit} OFFSET ${offset}`;
      data = rows.map((r) => ({
        albumName: r.albumName,
        artistName: r.artist,
        streams: num(r.streams),
        playtimeMs: num(r.playtimeMs),
      }));
    } else {
      const rows = await prisma.$queryRaw<Array<any>>`
        SELECT "contextUri" AS playlistUri, ${LATEST_PLAYLIST_NAME} AS playlistName,
               COUNT(*) AS streams, SUM("durationMs") AS playtimeMs
        FROM "Play" p ${where}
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
      FROM "Play" p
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
  //                 q matches track, any artist of it or album (case-insensitive substring)
  //   ?first=1      q matches only the artist a play counts for (lib/mainArtist.ts)
  // Pages by (playedAt, id) instead of an offset: stays fast deep in the
  // history (index on playedAt) and doesn't shift when new plays arrive.
  // The id breaks ties, a few plays share their playedAt. `total` (all rows
  // matching the filters) only comes with the first page, `days` has the count of
  // every day on the page (all its matching plays, not only those sent).
  app.get("/api/recently-played", async (request, reply) => {
    const query = request.query as Record<string, unknown>;
    const limit = parseLimit(query, 20, 200);
    const { from, to, error } = buildPlayedAtFilter(query);
    if (error) return reply.status(400).send({ error });

    const conditions = playedAtConditions(from, to);
    const pl = playlistCondition(query);
    if (pl) conditions.push(pl);
    const q = typeof query.q === "string" ? query.q.trim().slice(0, 200) : "";
    const firstOnly = q !== "" && query.first === "1";
    const source = firstOnly ? Prisma.sql`"Play" p ${JOIN_CATALOG}` : Prisma.sql`"Play" p`;
    if (firstOnly) {
      conditions.push(likeCondition(MAIN_ARTIST, q));
    } else if (q) {
      const texts = ["trackName", "artistName", "albumName"].map((column) => likeCondition(column, q));
      conditions.push(Prisma.sql`(${Prisma.join([...texts, anyArtistCondition(q)], " OR ")})`);
    }

    let after: Prisma.Sql | null = null;
    if (typeof query.cursor === "string" && query.cursor) {
      const cursor = decodeRecentCursor(query.cursor);
      if (!cursor) return reply.status(400).send({ error: "Invalid cursor" });
      // (playedAt, id) < cursor. The plain `playedAt <=` bound lets SQLite seek
      // into the playedAt index; with the OR alone it walks down from the newest row.
      after = Prisma.sql`("playedAt" <= ${cursor.playedAt}
        AND ("playedAt" < ${cursor.playedAt} OR "id" < ${cursor.id}))`;
    }

    // One extra row tells whether another page follows.
    const [found, totals] = await Promise.all([
      prisma.$queryRaw<Array<any>>`
        SELECT p."id", p."playedAt", p."spotifyUri", p."spotifyId", p."trackName", p."artistName",
               p."albumName", p."contextType", p."playlistName"
        FROM ${source} ${whereClause(after ? [...conditions, after] : conditions)}
        ORDER BY "playedAt" DESC, "id" DESC
        LIMIT ${limit + 1}`,
      after
        ? Promise.resolve(undefined)
        : prisma.$queryRaw<Array<{ total: number | bigint }>>`
            SELECT COUNT(*) AS total FROM ${source} ${whereClause(conditions)}`,
    ]);
    const total = totals && num(totals[0]?.total);
    const artists = artistsOfTracks([...new Set(found.flatMap((r) => r.spotifyId ?? []))] as string[]);
    const rows = found.map(({ spotifyId, ...r }) => {
      const further = furtherArtists(r.artistName, artists.get(spotifyId));
      return {
        ...r,
        id: String(r.id),
        playedAt: new Date(r.playedAt),
        artistName: further ? `${r.artistName}, ${further}` : r.artistName,
      };
    });
    const data = rows.slice(0, limit);
    const last = data[data.length - 1];
    const nextCursor = rows.length > limit && last ? encodeRecentCursor(last) : null;
    const days = await playsPerDay(source, conditions, data);
    return { data, nextCursor, days, ...(total === undefined ? {} : { total }) };
  });

  // "Forgotten": high historic plays, but nothing inside the current window.
  app.get("/api/forgotten", async (request, reply) => {
    const query = request.query as Record<string, unknown>;
    const { from, error } = buildPlayedAtFilter(query);
    if (error) return reply.status(400).send({ error });
    const boundary = from ?? new Date(Date.now() - FORGOTTEN_DAYS * 86_400_000);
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
