#!/usr/bin/env bash
# Dev build for the hub tile "Anytime Wrapped (Dev)": the current checkout, built for the hub path
# /SpotifyWrappedDev/ into hub-dev/dist, plus hub-dev/deploy-info.json (commit, date, dirty flag) for
# the "Stand …" line of the tile. The hub serves hub-dev/dist and proxies /SpotifyWrappedDev/api/ to
# the dev backend on 127.0.0.1:5000, which must be running (npm run dev in backend/). No hub deploy.
#
# The tile and the production app share one origin and so the localStorage keys. That is only the
# theme and a copy of accent and language, both real settings of the person.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="$PWD/hub-dev"
mkdir -p "$OUT"
(cd frontend && npm run -s typecheck && BASE_PATH=/SpotifyWrappedDev/ npx vite build --outDir "$OUT/dist" --emptyOutDir >/dev/null)
commit="$(git rev-parse --short=7 HEAD)"
dirty=false
[ -n "$(git status --porcelain)" ] && dirty=true
printf '{"commit":"%s","commitDate":"%s","deployedAt":"%s","dirty":%s}\n' \
  "$commit" "$(git log -1 --format=%cI HEAD)" "$(date -Iseconds)" "$dirty" >"$OUT/deploy-info.json"
echo "hub-dev: $commit (dirty: $dirty) → $OUT/dist"
