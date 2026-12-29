#!/usr/bin/env bash
# Replaces the dev database with last night's backup of the production one.
#
# Reads /srv/backups/latest/Spotify-Wrapped/spotify-wrapped.db (a self-contained copy, nightly at
# 03:15) and writes nothing below /srv. The production database itself is never opened. The Spotify
# account with its tokens is removed before the copy gets its place: a dev backend that knew it would
# poll Spotify next to the production one. The old dev database is replaced, there is no way back.
#
# No arguments on purpose: Claude Code may run exactly this command without asking (allow rule in
# ~/.claude/settings.json, Julian 2026-12-29). Changes to this script need Julian's OK.
set -euo pipefail

SRC=/srv/backups/latest/Spotify-Wrapped/spotify-wrapped.db
DIR="$HOME/dev-data/Spotify-Wrapped"
DST="$DIR/spotify-wrapped.db"
NODE=/srv/ops/node/bin/node

if [ "$#" -ne 0 ]; then
  echo "usage: $0 (no arguments)" >&2
  exit 2
fi
if [ ! -f "$SRC" ]; then
  echo "missing: $SRC" >&2
  exit 1
fi
# The dev backend holds the file open and would go on writing to the old one.
if ss -ltn | grep -q '127.0.0.1:5000 '; then
  echo "stop the dev backend on port 5000 first" >&2
  exit 1
fi

umask 077
mkdir -p "$DIR"
chmod 700 "$DIR"
NEW="$(mktemp "$DIR/.new-XXXXXX.db")"
trap 'rm -f "$NEW" "$NEW-wal" "$NEW-shm" "$NEW-journal"' EXIT
# A real copy, never a hard link: the backup shares files with older ones.
cp "$SRC" "$NEW"
chmod 600 "$NEW"

"$NODE" --disable-warning=ExperimentalWarning --input-type=module -e '
import { DatabaseSync } from "node:sqlite"
const db = new DatabaseSync(process.argv[1])
db.exec("PRAGMA journal_mode = DELETE; PRAGMA secure_delete = ON; DELETE FROM \"SpotifyAccount\"; VACUUM;")
const one = (sql) => Object.values(db.prepare(sql).get())[0]
if (one("SELECT count(*) FROM \"SpotifyAccount\"") !== 0) throw new Error("the account is still there")
const check = one("PRAGMA integrity_check")
if (check !== "ok") throw new Error(`integrity_check: ${check}`)
console.log(`${one("SELECT count(*) FROM \"Play\"")} plays, the last one ${one("SELECT max(\"playedAt\") FROM \"Play\"")}`)
db.close()
' "$NEW"

rm -f "$DST-wal" "$DST-shm"
mv "$NEW" "$DST"
echo "dev database: $DST (backup from $(date -r "$SRC" '+%Y-%m-%d %H:%M'))"
echo "next: npx prisma migrate deploy in backend/, then start the dev backend"
