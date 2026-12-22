#!/usr/bin/env bash
# Merges one request/plan PR (every changed file under docs/依頼/ or docs/計画.md), or says why it does not.
#   tools/requests/automerge.sh <pr> [<sha CI passed on>]
# With a sha: merges it if the PR is still there. Without one: only a PR that conflicts with main and that CI therefore
# never ran on (GitHub runs none on a conflict) — the lists are written again and checked here, as CI's requests job does.
# Needs GH_TOKEN, REPO (owner/name), OWNER; run from a full clone of main. (.github/workflows/requests-automerge.yml)
set -euo pipefail
pr="$1"
passed="${2:-}"

info=$(gh api "repos/$REPO/pulls/$pr" --jq '[.state, .head.sha, .head.ref, .user.login, (.draft|tostring), .head.repo.full_name, .base.ref] | @tsv')
IFS=$'\t' read -r state head branch author draft head_repo base <<<"$info"
if [ "$state" != open ]; then echo "PR #$pr is $state"; exit 0; fi
if [ -n "$passed" ] && [ "$head" != "$passed" ]; then echo "PR #$pr moved on to $head; CI for that commit decides"; exit 0; fi
if [ "$author" != "$OWNER" ] || [ "$draft" = "true" ] || [ "$head_repo" != "$REPO" ] || [ "$base" != main ]; then
  echo "PR #$pr is not eligible (author=$author draft=$draft repo=$head_repo base=$base)"; exit 0
fi
bad=$(gh api "repos/$REPO/pulls/$pr/files?per_page=100" \
  --jq 'def ok: startswith("docs/依頼/") or . == "docs/計画.md";
        .[] | select((.filename | ok | not) or .status == "removed"
                     or ((.previous_filename // "docs/計画.md") | ok | not)) | .filename')
count=$(gh api "repos/$REPO/pulls/$pr" --jq '.changed_files')
if [ -n "$bad" ] || [ "$count" -gt 100 ]; then
  echo "PR #$pr changes more than requests and the plan; nihongo-app merges it:"; echo "$bad"; exit 0
fi
# GitHub works out whether a PR conflicts a moment after main moves.
for _ in 1 2 3 4 5 6; do
  mergeable=$(gh api "repos/$REPO/pulls/$pr" --jq '.mergeable | tostring')
  [ "$mergeable" = null ] || break
  sleep 5
done
if [ -z "$passed" ]; then
  if [ "$mergeable" != false ]; then echo "PR #$pr does not conflict; its CI decides"; exit 0; fi
  runs=$(gh api "repos/$REPO/commits/$head/check-runs" --jq '.total_count')
  if [ "$runs" != 0 ]; then echo "PR #$pr has checks of its own; they decide"; exit 0; fi
fi
if [ "$mergeable" = false ]; then
  git config user.name "github-actions[bot]"
  git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
  git fetch -q origin main "$branch"
  # (from main: a request branch may be older than the script)
  script=$(mktemp)
  git show origin/main:tools/requests/merge-main.sh > "$script"
  git checkout -q -B request-pr "$head"
  bash "$script" origin/main
  python3 -I tools/requests/test_requests.py
  git push origin "HEAD:refs/heads/$branch"
  head=$(git rev-parse HEAD)
  sleep 10
fi
gh api -X PUT "repos/$REPO/pulls/$pr/merge" -f merge_method=squash -f sha="$head"
echo "Merged request/plan PR #$pr"
