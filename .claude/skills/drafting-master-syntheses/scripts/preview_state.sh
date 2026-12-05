#!/bin/bash
# Screenshots a reaction's step screen starting at one of its states (to see a later step's
# picture, chip or prompt without playing the earlier steps).
#   preview_state.sh FILE.json STATE_ID [DRAFTS_DIR]
# Writes a copy starting at STATE_ID into the drafts folder's scratch variants/ (picked up by
# preview.sh; delete it when done) and prints the PNG's path.
set -e
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel); cd "$ROOT"
DRAFTS=${3:-$(dirname "$1")}; DRAFTS=${DRAFTS%/}
T=${CLAUDE_JOB_DIR:+$CLAUDE_JOB_DIR/tmp}; T=${T:-/tmp}/preview-$(basename "$DRAFTS"); mkdir -p "$T/variants"
python3 - "$1" "$2" "$T/variants" <<'PY'
import json, sys
path, sid, out = sys.argv[1:]
r = json.load(open(path))
i = next(k for k, s in enumerate(r["steps"]) if s["fromStateId"] == sid)
r["steps"] = r["steps"][i:]; r["startStateId"] = sid
keep = {sid} | {s["toStateId"] for s in r["steps"]} | {s["fromStateId"] for s in r["steps"]}
r["stateIdToState"] = {k: v for k, v in r["stateIdToState"].items() if k in keep}
r["reactionSlug"] = "preview-" + sid
json.dump(r, open(f"{out}/preview-{sid}.json", "w"), ensure_ascii=False, indent=2)
PY
"$(dirname "$0")/preview.sh" "$DRAFTS" "play/preview-$2@1"
