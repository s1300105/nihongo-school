#!/usr/bin/env bash
# Merges main into the current branch of a request PR when only the generated lists conflict (docs/依頼/README.md and
# docs/依頼/<recipient>/README.md): they are written again from the request files. Any other conflict stops it.
#   tools/requests/merge-main.sh [origin/main]
set -euo pipefail
main="${1:-origin/main}"
cd "$(git rev-parse --show-toplevel)"
if ! git merge --no-commit --no-ff "$main"; then
  other=$(git -c core.quotepath=off diff --name-only --diff-filter=U | grep -vE '^docs/依頼/((app|content|assets|review)/)?README\.md$' || true)
  if [ -n "$other" ]; then
    echo "conflicts outside the generated lists:"; echo "$other"
    git merge --abort
    exit 1
  fi
  # main's lists stand in until they are written again
  git -c core.quotepath=off diff --name-only --diff-filter=U -z | xargs -0 git checkout --theirs --
fi
python3 -I tools/requests/requests.py
git add docs/依頼
python3 -I tools/requests/requests.py --check
git commit -m "Merge main（依頼の一覧を作り直した）"
