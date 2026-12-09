# 開発のルール（AIエージェント向け）

このリポジトリは、英語で学ぶ日本語のオンライン学習サービスです。
仕様は `docs/` にあります。**実装の細かい決まりは `docs/システム構成_詳細.md` を正とします。**

## 構成

| 場所 | 中身 | 言語 |
|---|---|---|
| `apps/web/` | 画面とAPIルート（Next.js App Router） | TypeScript |
| `worker/` | 重い処理、AIのまとめ処理、外部サービスの呼び出し | Python（uv） |
| `supabase/migrations/` | データベースの表、関数、アクセス制限（SQL） | SQL |
| `supabase/tests/` | アクセス制限のテスト | SQL |
| `schemas/` | データの形（JSON Schema）。AIの出力の指定、TypeScriptとPythonの検証で共有 | JSON |
| `prompts/` | AIへの指示文。`prompts/{仕事}/v{番号}.md` | Markdown |
| `packages/schemas/` | `schemas/` から自動で作るTypeScriptの型 | TypeScript |
| `content/sets/` | 手で書いた教材（`{コード}/set.json`。どのユニットの何コマ目かも書く）。`node tools/content/sets-sql.mjs` でSQLにして入れる（何度入れ直してもよい） | JSON・JS |
| `tools/demo/` | 手元のデモ（偽のデータとSupabase・Claudeの代役）と、デザインキャンバスの撮影。使い方は `tools/demo/README.md` | Shell・JS・Python |

## コマンド

```bash
pnpm install                 # TypeScriptの依存
pnpm -r typecheck            # 型の確認
pnpm -r test                 # TypeScriptのテスト
pnpm build                   # Next.jsの本番ビルド（NEXT_PUBLIC_SUPABASE_URL などのダミー値が必要）
pnpm schemas:gen             # schemas/ からTypeScriptの型を作り直す
cd worker && uv sync         # Pythonの依存
cd worker && uv run ruff check .
scripts/db-test.sh           # 手元のPostgresに全マイグレーションを当て、アクセス制限のテスト（pgTAP）を流す
scripts/db-test.sh --serve   # テスト用のDBを立てたままにし、TEST_DATABASE_URL を表示する
cd worker && TEST_DATABASE_URL=... uv run pytest   # Pythonのテスト（DBなしの部分だけなら変数なしで）
```

- `DEV_SWITCH=1` で動かすと、ログインの代わりにアカウントを選ぶ画面（/dev）が出て、右下の切り替えで生徒・講師・管理者の画面を行き来できる。開発用。試行期間中は本番（Vercel）でもオンにしている。**実際にビジネスを始める前に、この機能はコードごと消す**（Vercel の `DEV_SWITCH` を外し、`app/dev/`、`components/dev-switch*.tsx`、`lib/dev-switch*.ts`、`lib/server/dev-switch.ts`、2つの layout の `DevSwitchSlot`、`proxy.ts` の `DEV_SWITCH` の分岐、`.env.example` の行を削除）
- PDFの作成を手元で試すときは `uv sync --extra pdf` と `CHROMIUM_PATH`（Chromiumの実行ファイル）を使う
- AIを呼ぶテストは `tests/fakes.py` の FakeClient を使う。本物のAPIは呼ばない

## 画面の場所（apps/web/src/app）

| URL | 誰が | 中身 |
|---|---|---|
| `/home` `/sets/[code]/prep` `/practice/[id]` `/review` `/progress` `/account` | 生徒 | 今週のセット、予習、AI練習、復習、進み具合、プランと設定 |
| `/teach` `/teach/lessons/[id]` | 講師 | 授業の一覧、ブリーフ、録音のアップロード、誤りリストの承認 |
| `/studio` | 教材作成・主任講師 | セットの作成（AI生成）、チェック結果、手直し、承認、配信週の割り当て |
| `/lead` | 主任講師 | 授業の質の指標、承認の遅れ、生徒の評価 |
| `/support` | サポート | 生徒のレベルと状態、クラスとメンバー |
| `/admin` | 管理者 | AI費用、失敗したジョブ、権限、講師の契約と支払い |

## 決まりごと

- **表を変えるときは、新しいマイグレーションファイルを足す。** 既存のマイグレーションは書き換えない
- **表を足したら、必ずアクセス制限（RLS）を有効にし、`supabase/tests/` にテストを足す**
- service role の鍵（制限を通らない鍵）は、`worker/` とNext.jsのサーバー側（`apps/web/lib/server/`）だけで使う。ブラウザに出るコードで使わない
- AIの出力の形は `schemas/*.schema.json` に定義し、AIへの出力の指定（structured outputs）に使う。スキーマでは `minLength` などの数の制約は使えないので、件数の上限などは指示文とコードで確かめる
- AIのモデルはコードに書かない。環境変数 `ANTHROPIC_MODEL` で指定する
- Claude APIは公式SDK（Python：`anthropic`、TypeScript：`@anthropic-ai/sdk`）で呼ぶ。すべての呼び出しで `ai_calls` に記録する
- 指示文を変えるときは、既存のファイルを書き換えず、新しい版（`v2.md` など）を足す
- 生徒の名前は、AIに送る前に仮の記号（S1、S2…）に置き換える
- テストでは本物の外部APIを呼ばない。AIの返事は記録したものか、偽の部品で代用する
- 生徒の画面の文言は英語、スタッフの画面の文言は日本語
- 秘密の値はリポジトリに入れない。`.env.example` に名前だけ書く
- コミットは小さく。作業用ブランチで作業し、`main` に直接コミットしない
