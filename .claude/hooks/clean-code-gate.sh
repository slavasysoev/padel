#!/usr/bin/env bash
# Stop hook: after a big task, before Claude finishes the turn, it runs the clean-code skill.
# Big: at least `threshold` lines in src/ or scripts/ changed since the last review, or since the
# last commit if that is fewer. The reviewed state is kept in .git/ as a tree.
set -euo pipefail

threshold=150
paths=(src scripts)

input=$(cat)
cd "$(dirname "$0")/../.."
git_dir=$(git rev-parse --git-dir)
marker="$git_dir/clean-code-reviewed"

# The working copy of src/ and scripts/, untracked files included, as a tree.
index=$(mktemp)
cp "$git_dir/index" "$index"
GIT_INDEX_FILE=$index git add -A -- "${paths[@]}"
tree=$(GIT_INDEX_FILE=$index git write-tree)
rm "$index"

changed_lines() {
  git diff --numstat "$1" "$tree" -- "${paths[@]}" | awk '{ sum += $1 + $2 } END { print sum + 0 }'
}

changed=$(changed_lines HEAD)
reviewed=$(cat "$marker" 2>/dev/null || true)
if [ -n "$reviewed" ] && git cat-file -e "$reviewed^{tree}" 2>/dev/null; then
  since_review=$(changed_lines "$reviewed")
  changed=$((since_review < changed ? since_review : changed))
fi
if [ "$changed" -lt "$threshold" ]; then
  exit 0
fi
echo "$tree" >"$marker"
# Already sent back once this turn: let it stop rather than loop.
if echo "$input" | grep -q '"stop_hook_active" *: *true'; then
  exit 0
fi
echo "{\"decision\":\"block\",\"reason\":\"$changed lines changed in src/ and scripts/ since the last review: run the clean-code skill on the current diff and report its findings before finishing.\"}"
