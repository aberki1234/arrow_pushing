#!/bin/bash
# Builds the learner site with a drafts folder (and its Master challenge, if CHALLENGE_DIR is given)
# into build/site/, which the dev server (make dev, port 5173) serves, then screenshots a page.
#   preview.sh DRAFTS_DIR HASH [WIDTH] [HEIGHT] [CHALLENGE_DIR]
#   HASH: "play/<reactionSlug>@1" for a reaction, "master" for the Master week.
# Prints the PNG's path. A new hashed asset needs the dev server restarted; content does not.
set -e
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel); cd "$ROOT"
DRAFTS=${1%/}; HASH=$2; W=${3:-1300}; H=${4:-1300}; CH=$5
# A scratch folder per drafts folder, and a lock on build/site: several drafting sessions can
# share the one dev server without overwriting each other's build mid-screenshot.
T=${CLAUDE_JOB_DIR:+$CLAUDE_JOB_DIR/tmp}; T=${T:-/tmp}/preview-$(basename "$DRAFTS"); mkdir -p "$T"
mkdir -p build; exec 9>build/.preview.lock; flock 9
MASTER=(); [ -n "$CH" ] && MASTER=(--master-folder "$CH" --master-queue "$CH/masterQueue.json")
# Only reaction files: a drafts folder may also hold templates.json or review notes.
FILES=$(grep -l '"reactionSlug"' "$DRAFTS"/*.json 2>/dev/null | tr '\n' ' ')
EXTRA=$(ls "$T"/variants/*.json 2>/dev/null || true)
rm -rf "$T/site"
conda run -n mech_training bash -c "export PATH=\$CONDA_PREFIX/bin:\$PATH; npx tsx src/tooling/catalogueBuilding/shell/runFromShell.ts build fixtures/reactions/*.json $FILES $EXTRA --out $T/site --start-new-calendar ${MASTER[*]} 2>&1 | grep -iE 'error|refus' | head -5" || true
rm -rf build/site/r; mkdir -p build/site; cp -r "$T/site/." build/site/
C=$(ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux/chrome | tail -1); P=$T/preview-profile; rm -rf "$P"
OUT=$T/shot-$(echo "$HASH" | tr '/@' '--')-$W.png
"$C" --headless=new --no-sandbox --disable-gpu --user-data-dir="$P" --hide-scrollbars \
  --window-size="$W,$H" --virtual-time-budget=12000 --screenshot="$OUT" "http://localhost:5173/#/$HASH" 2>/dev/null
echo "$OUT"
