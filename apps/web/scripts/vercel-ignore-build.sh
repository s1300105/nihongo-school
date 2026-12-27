#!/usr/bin/env bash
# Vercel の「Ignored Build Step」（apps/web/vercel.json の ignoreCommand）。
# 本番の画面に関わるファイルが変わっていなければビルドしない。デプロイそのものは .github/workflows/deploy.yml が同じパスの変更のときだけ頼むので、これは手で頼んだときなどの念のための確かめ。
# 同じパスを .github/workflows/deploy.yml の paths にも書いている。変えるときは両方を直す。
# 終了コード：0 = ビルドしない、1 = ビルドする。迷ったときは必ずビルドする。
# 見なすパスと理由は docs/システム構成.md の 6 節。
set -u

APP_PATHS=(
  apps/web
  ':(exclude)apps/web/scripts'
  content/drafts
  package.json
  pnpm-lock.yaml
  pnpm-workspace.yaml
  .npmrc
  .nvmrc
  .node-version
)

root=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "git が使えないのでビルドする"; exit 1; }
cd "$root" || exit 1

has_commit() { [ -n "$1" ] && git cat-file -e "$1^{commit}" 2>/dev/null; }

# 比べる相手：前に成功したデプロイのコミット。なければ（ブランチの最初のデプロイ）main との分かれ目、それもなければ一つ前のコミット。
base="${VERCEL_GIT_PREVIOUS_SHA:-}"
if ! has_commit "$base"; then
  if [ -n "$base" ]; then
    echo "前のデプロイのコミット ${base} が手元の履歴にないのでビルドする"
    exit 1
  fi
  base=""
  if has_commit origin/main; then base=$(git merge-base HEAD origin/main 2>/dev/null || true); fi
  if ! has_commit "$base" || [ "$base" = "$(git rev-parse HEAD)" ]; then base=$(git rev-parse -q --verify HEAD^ 2>/dev/null || true); fi
  if ! has_commit "$base"; then echo "比べる相手のコミットがないのでビルドする"; exit 1; fi
fi

git diff --quiet "$base" HEAD -- "${APP_PATHS[@]}"
status=$?
if [ "$status" -eq 0 ]; then
  echo "アプリに関わる変更がない（${base:0:7}..HEAD）のでビルドしない"
  exit 0
fi
if [ "$status" -eq 1 ]; then
  echo "アプリに関わる変更がある（${base:0:7}..HEAD）のでビルドする"
  git diff --name-only "$base" HEAD -- "${APP_PATHS[@]}" | head -20
else
  echo "差分を取れなかったのでビルドする"
fi
exit 1
