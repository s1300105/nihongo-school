# 開発のルール（AIエージェント向け）

このリポジトリは、英語で学ぶ日本語の学習サービスです。一人で学ぶ、ゲームのように楽しいサービスで、マスコット（河童）と一緒に学びます（講師とのレッスンはありません）。
仕様は `docs/` にあります。**生徒の学び方・画面・ゲームの仕組みは `docs/ゲームと学び方.md`、それ以外の実装の細かい決まりは `docs/システム構成_詳細.md` を正とします**（後者の講師まわりの記述は古いものです）。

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
| `content/syllabus/` | ランクごとの教える語彙と文法の一覧（`n5/vocab.csv`・`grammar.csv`）。`python3 -I tools/syllabus/build_n5.py` で作る。町とマスへの割り当ては `n5/places.txt`（`python3 -I tools/syllabus/check_n5.py --write` で検査し、`docs/N5_シラバス.md` を作る）。データベースへは `python3 -I tools/syllabus/syllabus_sql.py` の SQL で入れる。方針は `docs/教材の構成.md` | CSV・Python |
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

- `DEV_SWITCH=1` で動かすと、ログインの代わりにアカウントを選ぶ画面（/dev）が出て、右下の切り替えで生徒・管理者の画面を行き来できる。開発用。試行期間中は本番（Vercel）でもオンにしている。**実際にビジネスを始める前に、この機能はコードごと消す**（Vercel の `DEV_SWITCH` を外し、`app/dev/`、`components/dev-switch*.tsx`、`lib/dev-switch*.ts`、`lib/server/dev-switch.ts`、2つの layout の `DevSwitchSlot`、`proxy.ts` の `DEV_SWITCH` の分岐、`.env.example` の行を削除）
- PDFの作成を手元で試すときは `uv sync --extra pdf` と `CHROMIUM_PATH`（Chromiumの実行ファイル）を使う
- AIを呼ぶテストは `tests/fakes.py` の FakeClient を使う。本物のAPIは呼ばない

## 画面の場所（apps/web/src/app）

| URL | 誰が | 中身 |
|---|---|---|
| `/home` `/practice` `/leagues` `/shop` `/profile` `/account` | 生徒 | 道のり、練習、リーグ、ショップ、プロフィール、プランと設定 |
| `/lesson/[code]` `/practice/play` `/talk/[id]` | 生徒（全画面） | レッスンのパート、練習、マスコットとの会話 |
| `/studio` | 教材作成・教材の承認者 | セットの作成（AI生成）、チェック結果、手直し、承認、カリキュラム、ランク |
| `/support` | サポート | 生徒のレベルと状態 |
| `/admin` | 管理者 | AI費用、失敗したジョブ、権限 |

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
- シラバスのマスに置いた教材は、そのマスまでに教える語・文法・かなだけで書く。未習があると承認も公開もできない（データベースの `guard_set_syllabus` が止める。検査は `apps/web/src/lib/syllabus/check.ts`）
- XP・きゅうり・リーグなどの報酬は、データベースの関数だけが決めて書く（`docs/ゲームと学び方.md`）。アプリから直接書かない
- マスコットは Rive のアニメーション `apps/web/public/animations/kappa.riv`（別のチャットで制作。`.riv` は直接いじらず、受け渡しの決まりは `docs/河童アニメーション_受け渡し.md`）。アニメーション担当の文書や依頼とシステム側で決めたことが食い違うときは、アプリの挙動についてはシステム側の決定を優先する（読み込むファイル・組み込み方・配置など。受け渡しの文書の冒頭の枠にまとめてある）。受け取ったがまだ使わない `.riv` は `content/animations/` に置く。名前と使う名前（アートボード・ステートマシン・`action`）は `apps/web/src/lib/mascot.ts`。画面では `<Mascot action=…>` を使う（妖怪の仲間4体は `character="chochin" | "tengu" | "tanuki" | "kitsune"`）
- 秘密の値はリポジトリに入れない。`.env.example` に名前だけ書く
- コミットは小さく。作業用ブランチで作業し、`main` に直接コミットしない
