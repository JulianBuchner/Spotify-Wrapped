import { FastifyPluginAsync } from "fastify";
import { prisma } from "../db";
import {
  buildPlayedAtFilter,
  playedAtConditions,
  whereClause,
} from "../lib/dateFilter";
import { parseLimit, num } from "../lib/query";
import { JOIN_CATALOG, MAIN_ARTIST } from "../lib/mainArtist";

const wrappedRoutes: FastifyPluginAsync = async (app) => {
  // Most-streamed artist for each month.
  app.get("/api/wrapped/top-artist-per-month", async (request, reply) => {
    const query = request.query as Record<string, unknown>;
    const { from, to, error } = buildPlayedAtFilter(query);
    if (error) return reply.status(400).send({ error });
    const where = whereClause(playedAtConditions(from, to));

    const rows = await prisma.$queryRaw<Array<any>>`
      WITH perArtist AS (
        SELECT strftime('%Y-%m', p."playedAt", 'localtime') AS month,
               ${MAIN_ARTIST} AS artist,
               COUNT(*) AS streams
        FROM "Play" p ${JOIN_CATALOG} ${where}
        GROUP BY month, artist
      )
      SELECT month, artist, streams FROM (
        SELECT *, ROW_NUMBER() OVER (PARTITION BY month ORDER BY streams DESC, artist ASC) AS rn
        FROM perArtist
      ) WHERE rn = 1 ORDER BY month`;
    return {
      data: rows.map((r) => ({
        month: r.month,
        artistName: r.artist,
        streams: num(r.streams),
      })),
    };
  });

  // First day each album was played twice or more ("obsessions").
  app.get("/api/wrapped/album-obsessions", async (request, reply) => {
    const query = request.query as Record<string, unknown>;
    const { from, to, error } = buildPlayedAtFilter(query);
    if (error) return reply.status(400).send({ error });
    const where = whereClause(playedAtConditions(from, to));

    const rows = await prisma.$queryRaw<Array<any>>`
      SELECT albumName, artist, MIN(day) AS firstObsessionDay FROM (
        SELECT p."albumName" AS albumName, ${MAIN_ARTIST} AS artist,
               strftime('%Y-%m-%d', p."playedAt", 'localtime') AS day, COUNT(*) AS c
        FROM "Play" p ${JOIN_CATALOG} ${where}
        GROUP BY p."albumName", day
        HAVING c >= 2
      ) GROUP BY albumName ORDER BY firstObsessionDay`;
    return {
      data: rows.map((r) => ({
        date: r.firstObsessionDay,
        albumName: r.albumName,
        artistName: r.artist,
      })),
    };
  });

  // Proxy for "albums played front to back": true playthrough detection needs
  // track lists (deferred with enrichment). Until then: top albums by streams,
  // with how many distinct tracks of the album were actually heard.
  app.get("/api/wrapped/top-albums", async (request, reply) => {
    const query = request.query as Record<string, unknown>;
    const { from, to, error } = buildPlayedAtFilter(query);
    if (error) return reply.status(400).send({ error });
    const where = whereClause(playedAtConditions(from, to));
    const limit = parseLimit(query, 50, 200);

    const rows = await prisma.$queryRaw<Array<any>>`
      SELECT p."albumName" AS albumName, ${MAIN_ARTIST} AS artist,
             COUNT(*) AS streams, SUM(p."durationMs") AS playtimeMs,
             COUNT(DISTINCT p."spotifyUri") AS distinctTracksPlayed
      FROM "Play" p ${JOIN_CATALOG} ${where}
      GROUP BY p."albumName"
      ORDER BY streams DESC
      LIMIT ${limit}`;
    return {
      data: rows.map((r) => ({
        albumName: r.albumName,
        artistName: r.artist,
        streams: num(r.streams),
        playtimeMs: num(r.playtimeMs),
        distinctTracksPlayed: num(r.distinctTracksPlayed),
      })),
    };
  });
};

export default wrappedRoutes;
