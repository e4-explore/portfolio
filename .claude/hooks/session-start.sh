#!/bin/sh
# Claude Code SessionStart hook (local and cloud sessions).
# 1. Turns on the repo's versioned git hooks (.githooks/), which document every merge into
#    main and add each Claude session's chat log to its branch commits.
# 2. Tells later git commands in this session which chat transcript is theirs, through
#    DOCUMENT_ITERATIONS_TRANSCRIPT (written to $CLAUDE_ENV_FILE).
# Never fails: a problem here must not stop a session from starting.

input=$(cat 2>/dev/null)
dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"

if [ -d "$dir/.githooks" ] && git -C "$dir" rev-parse --git-dir >/dev/null 2>&1; then
  git -C "$dir" config core.hooksPath .githooks 2>/dev/null
fi

if [ -n "$CLAUDE_ENV_FILE" ] && command -v python3 >/dev/null 2>&1; then
  transcript=$(printf '%s' "$input" | python3 -c 'import json,sys
try:
    print(json.load(sys.stdin).get("transcript_path") or "")
except Exception:
    print("")' 2>/dev/null)
  if [ -n "$transcript" ]; then
    printf 'export DOCUMENT_ITERATIONS_TRANSCRIPT=%s\n' "'$(printf '%s' "$transcript" | sed "s/'/'\\\\''/g")'" >> "$CLAUDE_ENV_FILE"
  fi
fi
exit 0
