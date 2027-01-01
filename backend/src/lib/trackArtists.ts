import { Prisma } from "@prisma/client";
import { likeCondition } from "./query";
import { readOnlyDb } from "./rawDb";

// ---------------------------------------------------------------------------
// All artists of a play, to find and to show it. Play.artistName has them for
// what the poller recorded, but only the artist of the album for the data
// export. The catalog knows all of them for both (Track.artistIds), so the
// search looks there too, and the text gets the names it lacks: a hit for "Hans
// Zimmer" has to show why it is one. Nothing is counted by this, that is
// lib/mainArtist.ts.
// ---------------------------------------------------------------------------

/** Plays with an artist, first or not, that has `q` in the name. For "Play" p. */
export function anyArtistCondition(q: string): Prisma.Sql {
  return Prisma.sql`p."spotifyId" IN (
    SELECT t."spotifyId" FROM "Track" t, json_each(t."artistIds") j
    JOIN "Artist" a ON a."spotifyId" = j.value
    WHERE ${likeCondition(Prisma.sql`a."name"`, q)})`;
}

/** Artists in Spotify's order by track id, for these tracks or for all. Only tracks with several. */
export function artistsOfTracks(trackIds?: string[]): Map<string, string[]> {
  const only = trackIds ? `AND t."spotifyId" IN (${trackIds.map(() => "?").join(", ")})` : "";
  const rows = readOnlyDb()
    .prepare(
      `SELECT t."spotifyId", a."name"
       FROM "Track" t, json_each(t."artistIds") j JOIN "Artist" a ON a."spotifyId" = j.value
       WHERE json_array_length(t."artistIds") > 1 AND a."name" != '' ${only}
       ORDER BY t."spotifyId", j.key`
    )
    .raw()
    .all(...(trackIds ?? [])) as Array<[string, string]>;
  const out = new Map<string, string[]>();
  for (const [id, name] of rows) {
    const names = out.get(id);
    if (names) names.push(name);
    else out.set(id, [name]);
  }
  return out;
}

/** "JAŸ-Z" and "Jay-Z" are the same name. */
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** The names `text` does not have yet, as "A, B", or null. */
export function furtherArtists(text: string, names: string[] | undefined): string | null {
  if (!names) return null;
  const known = fold(text);
  return names.filter((name) => !known.includes(fold(name))).join(", ") || null;
}
