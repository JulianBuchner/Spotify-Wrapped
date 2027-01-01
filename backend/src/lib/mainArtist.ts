import { Prisma } from "@prisma/client";

// ---------------------------------------------------------------------------
// Which artist a play counts for. Play.artistName is a text to show and depends
// on the source: the poller stores every artist of the track ("Alan Walker,
// Hans Zimmer"), the data export only the artist of the album ("Alan Walker").
// Grouping by it makes every collaboration an artist of its own. So whatever
// counts or ranks artists, or names the artist of an album, uses the first
// artist of the track from the catalog, the one its genres come from too. A
// single song keeps the text with all its artists.
//
// A play the catalog does not know (the first minutes of a new track, or a track
// Spotify removed) falls back to its text.
//
// Use both with "Play" p. durationMs, albumName and spotifyId then need the p.
// Name the result `artist`, not `artistName`: GROUP BY artistName would mean the
// column of Play again, not the alias.
// ---------------------------------------------------------------------------

/** The same as plain SQL, for the raw better-sqlite3 path. */
export const JOIN_CATALOG_SQL = `
  LEFT JOIN "Track" t ON t."spotifyId" = p."spotifyId"
  LEFT JOIN "Artist" a ON a."spotifyId" = t."primaryArtistId"`;
export const MAIN_ARTIST_SQL = `COALESCE(NULLIF(a."name", ''), p."artistName")`;

export const JOIN_CATALOG = Prisma.raw(JOIN_CATALOG_SQL);
export const MAIN_ARTIST = Prisma.raw(MAIN_ARTIST_SQL);
