# 開発のルール（AIエージェント向け）

このリポジトリは、英語で学ぶ日本語の学習サービスです。一人で学ぶ、ゲームのように楽しいサービスで、マスコット（河童）と一緒に学びます（講師とのレッスンはありません）。
仕様は `docs/` にあります。**生徒の学び方・画面・ゲームの仕組みは `docs/ゲームと学び方.md`、それ以外の実装の細かい決まりは `docs/システム構成_詳細.md` を正とします**（後者の講師・セット・AIまわりの記述は古いものです）。

アカウントの役割は「生徒」と「管理者」の2つだけです。管理者は生徒と同じ画面に加えて `/admin`（生徒の一覧と進み具合、教材の確認、アカウントの操作）を使えます。今はAIを呼ぶ機能はありません。

## 構成

| 場所 | 中身 | 言語 |
|---|---|---|
| `apps/web/` | 画面とAPIルート（Next.js App Router） | TypeScript |
| `worker/` | 裏で動く仕事（通知のメール、データの書き出しと削除）と、辞書の取り込み | Python（uv） |
| `supabase/migrations/` | データベースの表、関数、アクセス制限（SQL） | SQL |
| `supabase/tests/` | アクセス制限のテスト | SQL |
| `content/syllabus/` | ランクごとの教える語彙と文法の一覧（`n5/vocab.csv`・`grammar.csv`）。`python3 -I tools/syllabus/build_n5.py` で作る。町とマスへの割り当ては `n5/places.txt`（`python3 -I tools/syllabus/check_n5.py --write` で検査し、`docs/N5_シラバス.md` を作る）。データベースへは `python3 -I tools/syllabus/syllabus_sql.py` の SQL で入れる。方針は `docs/教材の構成.md` | CSV・Python |
| `tools/demo/` | 手元のデモ（偽のデータとSupabaseの代役）。使い方は `tools/demo/README.md` | Shell・JS |
| `tools/movies/` | 町と町のあいだの動画（mp4）を変換して `apps/web/public/movies/` に置く `prepare.sh`。一覧は `apps/web/src/lib/movies.ts`、決まりは `docs/町の移動の動画.md` | Shell |

## コマンド

```bash
pnpm install                 # TypeScriptの依存
pnpm -r typecheck            # 型の確認
pnpm -r test                 # TypeScriptのテスト
pnpm build                   # Next.jsの本番ビルド（NEXT_PUBLIC_SUPABASE_URL などのダミー値が必要）
cd worker && uv sync         # Pythonの依存
cd worker && uv run ruff check .
scripts/db-test.sh           # 手元のPostgresに全マイグレーションを当て、アクセス制限のテスト（pgTAP）を流す
scripts/db-test.sh --serve   # テスト用のDBを立てたままにし、TEST_DATABASE_URL を表示する
cd worker && TEST_DATABASE_URL=... uv run pytest   # Pythonのテスト（DBなしの部分だけなら変数なしで）
```

- `DEV_SWITCH=1` で動かすと、ログインの代わりにアカウントを選ぶ画面（/dev）が出て、右下の切り替えで生徒・管理者の画面を行き来できる。開発用。試行期間中は本番（Vercel）でもオンにしている。**実際にビジネスを始める前に、この機能はコードごと消す**（Vercel の `DEV_SWITCH` を外し、`app/dev/`、`components/dev-switch*.tsx`、`lib/dev-switch*.ts`、`lib/server/dev-switch.ts`、2つの layout の `DevSwitchSlot`、`proxy.ts` の `DEV_SWITCH` の分岐、`.env.example` の行を削除）

## 画面の場所（apps/web/src/app）

| URL | 誰が | 中身 |
|---|---|---|
| `/home` `/practice` `/vocabulary` `/leagues` `/shop` `/profile` `/account` | 生徒 | N5の旅の地図、練習、単語、リーグ、ショップ、プロフィール、プランと設定 |
| `/place/[id]` `/practice/review` `/practice/speed` `/quiz` `/call/[id]` `/meet/[id]` | 生徒（全画面） | マスのレッスン、記憶の復習、スピード、単語クイズ、電話、道での出会い（はじめては町の地図の上で） |
| `/admin` | 管理者 | 生徒の一覧と進み具合（`/admin/students/[id]`。ランク・管理者の権限・進み具合のリセット） |
| `/admin/content` | 管理者 | 町とマスの教材を生徒が見る順に1画面ずつ確認し、問題なし／問題ありを記録。録音の有無の確認 |
| `/admin/content/issues` | 管理者 | 教材の確認で記録した問題の一覧（対応済みにする、文章でコピー） |

## 決まりごと

- **表を変えるときは、新しいマイグレーションファイルを足す。** 既存のマイグレーションは書き換えない
- **表を足したら、必ずアクセス制限（RLS）を有効にし、`supabase/tests/` にテストを足す**
- service role の鍵（制限を通らない鍵）は、`worker/` とNext.jsのサーバー側（`apps/web/lib/server/`）だけで使う。ブラウザに出るコードで使わない
- 管理者だけの書き込み（ランク・権限・リセット）は、`require_admin()` で確かめる SECURITY DEFINER の関数（`admin_*`）を通し、`audit_log` に残す。管理者が他の生徒の行を読むのは、RLS の `has_app_role('admin')` で許す
- 役割は `student` と `admin` だけ（`user_roles_two_roles` の制約）。列挙型 `app_role` には古い値が残っているが使わない
- テストでは本物の外部APIを呼ばない
- 生徒の画面の文言は英語、管理者の画面の文言は日本語
- シラバスのマスに置いた教材は、そのマスまでに教える語・文法・かなだけで書く（検査は `apps/web/src/lib/syllabus/check.ts`。CI のテストで止まる）
- XP・きゅうり・リーグなどの報酬は、データベースの関数だけが決めて書く（`docs/ゲームと学び方.md`）。アプリから直接書かない
- マスコットは Rive のアニメーション `apps/web/public/animations/kappa.riv`（別のチャットで制作。`.riv` は直接いじらず、受け渡しの決まりは `docs/河童アニメーション_受け渡し.md`）。アニメーション担当の文書や依頼とシステム側で決めたことが食い違うときは、アプリの挙動についてはシステム側の決定を優先する（読み込むファイル・組み込み方・配置など。受け渡しの文書の冒頭の枠にまとめてある）。受け取ったがまだ使わない `.riv` は `content/animations/` に置く。名前と使う名前（アートボード・ステートマシン・`action`）は `apps/web/src/lib/mascot.ts`。画面では `<Mascot action=…>` を使う（妖怪の仲間4体は `character="chochin" | "tengu" | "tanuki" | "kitsune"`）
- 秘密の値はリポジトリに入れない。`.env.example` に名前だけ書く
- コミットは小さく。作業用ブランチで作業し、`main` に直接コミットしない
