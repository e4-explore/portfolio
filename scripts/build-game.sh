#!/usr/bin/env bash
# Build the Three.js house game (game/) into the portfolio's public/ folder so the site
# serves it at /play/house/. Builds from a clean checkout of a commit (default: HEAD), so
# uncommitted work in game/ never leaks onto the live site.
#
#   scripts/build-game.sh            # build HEAD
#   scripts/build-game.sh main       # build another ref
#
# Then commit public/play/house/ and push; Vercel serves it with the rest of the site.
set -euo pipefail

REF="${1:-HEAD}"
BASE="/play/house/"
ROOT="$(git rev-parse --show-toplevel)"
OUT="$ROOT/public/play/house"
TMP="$(mktemp -d)"

cleanup() {
  git -C "$ROOT" worktree remove --force "$TMP/src" >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

git -C "$ROOT" worktree add --detach "$TMP/src" "$REF" >/dev/null
cd "$TMP/src/game"
npm ci --no-audit --no-fund --loglevel=error
npx vite build --base="$BASE" --outDir "$TMP/out" --emptyOutDir

rm -rf "$OUT"
mkdir -p "$(dirname "$OUT")"
cp -R "$TMP/out" "$OUT"
echo "Built $(git -C "$ROOT" rev-parse --short "$REF") into public/play/house ($(du -sh "$OUT" | cut -f1))"
