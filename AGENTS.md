# 開発の決まり（どの AI・どのチャットも共通）

このリポジトリは、英語で日本語を学ぶゲーム型の学習サービスです。生徒は妖怪の国を河童と一緒に旅しながら、一人で学びます（講師のレッスンも AI の会話もありません）。
Claude・ほかの AI・人のどれが作業するときも、この文書の決まりに従ってください。

> **AI の担当へ：** あなたがどの担当かは、プロジェクトとチャットの名前に書いた役割名（`nihongo-app`・`nihongo-content`・`nihongo-assets`・`nihongo-review`）でわかります。あなたへの指示は [docs/AIプロジェクトの設定.md](docs/AIプロジェクトの設定.md) の自分の役割名の節にあり、作業を始める前に毎回、この文書と一緒に読みます。指示はリポジトリで伝え、チャットでは伝えません。

> **このリポジトリは公開されています。** 秘密の値（鍵・パスワード）、利用者の個人情報、メールアドレスを、コード・文書・コミットメッセージに書かないでください。

## 1. 最初に読むもの

| 順 | 文書 | 中身 |
|---|---|---|
| 1 | [README.md](README.md) | 全体の地図、文書の一覧 |
| 2 | この文書 | 構成、コマンド、決まりごと |
| 3 | [docs/世界観.md](docs/世界観.md) | **世界・キャラクター・見た目・話し方の正**。町・キャラクター・素材・画面・教材の文を作る前に必ず読む |
| 4 | [docs/軽さと品質.md](docs/軽さと品質.md) | **重さの目安と、下げない品質**。読み込む物・ファイル・3D を足す前に必ず読む |
| 5 | [docs/やり取りの決まり.md](docs/やり取りの決まり.md) | チャット・AI の間の受け渡し（ブランチ、依頼の文書） |
| 6 | [docs/AIプロジェクトの設定.md](docs/AIプロジェクトの設定.md) の自分の節 | **自分のプロジェクトへの指示**。プロジェクトの設定の欄には短い固定の文だけを貼り、指示はここで伝える |
| 7 | `docs/依頼/<自分>/`（一覧は [docs/依頼/README.md](docs/依頼/README.md)） | 自分あての依頼（`app/`・`content/`・`assets/`・`review/`） |
| 8 | [docs/計画.md](docs/計画.md) の自分の節 | **次の仕事の計画**。依頼がなくなったら、ここの次の項目に進む |

仕事に合わせて読むもの：
- 生徒の学び方・画面・ゲームの仕組み → [docs/ゲームと学び方.md](docs/ゲームと学び方.md)
- 技術・データ・本番への反映 → [docs/システム構成.md](docs/システム構成.md)
- 教材 → [docs/教材の構成.md](docs/教材の構成.md)、[docs/教材の書き方.md](docs/教材の書き方.md)、[docs/N5_シラバス.md](docs/N5_シラバス.md)
- キャラクターの動画 → [docs/キャラクター素材の受け渡し.md](docs/キャラクター素材の受け渡し.md)
- 町の地図 → [tools/world/README.md](tools/world/README.md)、町の移動の動画 → [docs/町の移動の動画.md](docs/町の移動の動画.md)

## 2. 分担（4 つのプロジェクト）

Claude Code と Codex に、プロジェクトを 2 つずつ作って分担します。**各プロジェクトへの指示は [docs/AIプロジェクトの設定.md](docs/AIプロジェクトの設定.md) の自分の節で伝えます。** 作業を始める前に、毎回そこを読みます。指示を変えるときはその文書を直し、プロジェクトの設定の欄は貼り替えません。

| プロジェクト | AI | 役割 | 持ち場（変えてよい所） | 場所 | ブランチ |
|---|---|---|---|---|---|
| **nihongo-app** | Claude Code | 開発・取りまとめ：アプリ、データベース、文書、世界観の番人。全員の PR の点検、`main` への取り込み、本番への反映、録音の作成 | ほかの 3 つの持ち場以外のすべて（`apps/web/src/`・`supabase/`・`worker/`・`docs/`・`AGENTS.md`・`.github/` など） | クラウド | `claude/app-…`（`claude/build-foundation` も） |
| **nihongo-content** | Claude Code | 教材：Town と Chapter の教材を書く・検査する。教えた語の点検 | `content/syllabus/`・`tools/syllabus/`・`docs/N5_シラバス.md`・`docs/教材の書き方.md`・`docs/教材の構成.md`（例外：`apps/web/src/lib/furigana-words.json` は、`scripts/furigana.ts` で作り直した結果だけ入れてよい） | クラウド | `claude/content-…` |
| **nihongo-assets** | Codex | 3D の素材：町の地図、キャラクターの動画、町の移動の動画 | `tools/world/`・`apps/web/public/world/`・`apps/web/public/animations/mascot/`・`tools/movies/`・`apps/web/public/movies/`・`docs/キャラクター素材の受け渡し.md`・`docs/町の移動の動画.md` | デスクトップ（RTX 3090） | `codex/assets-…` |
| **nihongo-review** | Codex | 点検とマーケティング：大きな PR と教材の点検、マーケティング用の Short | `tools/shorts/`（書き出した動画は Git に入れない）。点検は PR のコメントだけ | クラウド | `codex/review-…` |

- **自分の持ち場の外は変えない。** 変えてほしいときは、変えずに依頼を出す。依頼は、受ける側のフォルダ（`docs/依頼/app/`・`content/`・`assets/`・`review/`）に置く。`docs/依頼/` はどの担当も書いてよい。`docs/計画.md` は、自分の節の状態と PR の欄だけ、どの担当も書いてよい。各担当は、作業を始める前に自分のフォルダを見る。素材を読み込むコード（`components/journey/`、`components/mascot*.tsx`、`lib/mascot.ts`、`lib/journey.ts`）は nihongo-app の持ち場。
- **`main` への取り込みと本番（データベース・Storage・Vercel）への反映は nihongo-app だけがする。** ただし、`docs/依頼/` だけを変える依頼専用の PR は、CI が通れば自動で `main` に入る（3 節「依頼の決まり」の 3）。教材を本番のデータベースに入れるのと、録音を作って入れるのも nihongo-app。ほかの 3 つは PR を出す。
- **点検の組み合わせ：**
  - 教材の PR（nihongo-content）→ nihongo-review が点検 → nihongo-app が入れる
  - 素材の PR（nihongo-assets）→ nihongo-app が点検（世界観と重さ）して入れる
  - nihongo-app の大きな PR → nihongo-review が点検
  - Short の台本 → nihongo-content（または nihongo-app）が日本語と世界観を点検
  - 点検を頼むのも、依頼の文書（受ける側のフォルダ）でする。チャットで頼まない。
- **世界観の番人は nihongo-app。** `docs/世界観.md` を変えたいときは、どのプロジェクトも案の PR を出し、ユーザーが決める。
- GPU が要る仕事（Blender の書き出し、本物のブラウザでの見た目の確認）はデスクトップで。それ以外はクラウドでよい。
- 同じプロジェクトの中でいくつものチャットを同時に使ってもよい。そのときも、同じファイルを 2 つのチャットで同時に直さない。

## 3. いちばん大事な 4 つ

1. **日本語の自然さと正確さは、絶対に守る。** 生徒に見せる日本語・英語・説明・読み・録音は、自然で、正しい物だけにします。ユーザーの言葉（2026-12-27）：「自然さ、正確性は絶対に守って。そうでないと、学習アプリとして致命的な欠陥となる」。**文の数・語のまんべんなさ・締め切りなど、ほかのどの目標よりも上です。** 目標に届かなくても、少しでも迷う文は入れません。意味が通じるだけでは足りません。書いた側とは別の担当が 1 文ずつ点検します（確かめ方は [docs/教材の構成.md](docs/教材の構成.md) の 3.7 節の 7、[docs/教材の書き方.md](docs/教材の書き方.md) の 7 節）。
2. **世界観をそろえる。** 新しい町・キャラクター・絵・文・画面は、[docs/世界観.md](docs/世界観.md) に合わせます（箱庭とおもちゃ、和の田舎町、こわくない妖怪、色は町から取る、N5 ではだれも「です・ます」）。世界観を変えたいときは、先に `docs/世界観.md` を直す PR を出します。
3. **重くしない。ただし品質を下げすぎない。** [docs/軽さと品質.md](docs/軽さと品質.md) の目安と「下げない線」を守ります。見える物だけを、見える大きさで、必要になってから読み込みます。重さを測った値は PR に書きます。
4. **依頼の決まりを守る。** 担当の間のやり取りは、チャットではなく、リポジトリの依頼の文書だけで行います。どの担当も、下の決まりを守ります。依頼がなくなったら、待たずに [docs/計画.md](docs/計画.md) の自分の節の次の項目に進みます（下の 9）。

### 依頼の決まり（全員が守る）

| 受ける側 | 依頼の置き場 |
|---|---|
| nihongo-app | `docs/依頼/app/` |
| nihongo-content | `docs/依頼/content/` |
| nihongo-assets | `docs/依頼/assets/` |
| nihongo-review | `docs/依頼/review/` |

1. **自分あての依頼を、こまめに確かめる。** 次のときに毎回、`git fetch` して main の最新の自分のフォルダを見る。
   - チャットで作業を始めるとき
   - 一つの作業（PR を出す、頼まれたことを終える など）を終えるたび
   - チャットの返事を終える前

   チャットで呼ばれない間も、各プロジェクトに設定した 1 時間ごとの定期の作業（[docs/AIプロジェクトの設定.md](docs/AIプロジェクトの設定.md) の「定期の作業」）が同じことをする。

   出ている依頼（状態が「出した」）があれば、すぐ「受けた」にし、今の作業の区切りがつきしだい実行する。急ぎでなく今の作業を先にするときも、「受けた」にはすぐする。
2. **自分の持ち場の外を変えたいときは、変えずに依頼を出す。** 受ける側のフォルダに、1 件 1 ファイルで置く。`docs/依頼/` だけは、どの担当も書いてよい（持ち場の例外）。ファイル名は `<出した日>_<出す側>から<受ける側>_<中身>.md`。いくつもの担当に頼むときは、受ける側ごとに 1 件ずつ分ける。
3. **依頼の出し入れは、依頼専用の PR でする。** 依頼を出す・「受けた」にする・取り下げるときは、`docs/依頼/` だけを変える PR を出す（作業の PR に混ぜない）。この PR は、CI が通れば自動で `main` に入る（`.github/workflows/requests-automerge.yml`。同じリポジトリのブランチで、下書きでなく、ファイルを消さないものに限る）。こうして、依頼が PR の中に置かれたまま放っておかれないようにする。ほかの依頼と一覧（`README.md`）だけがぶつかったときも、一覧を作り直して自動で入る（`tools/requests/merge-main.sh`）。出したときにもう `main` とぶつかっている PR は、GitHub が CI を走らせないので、`main` が変わるたびと 30 分ごとに探し、一覧を作り直して依頼の検査だけを通してから入れる（`tools/requests/automerge.sh`）。
4. **依頼の頭に記録欄を書く。** 状態・出す側・受ける側・出した日・受けた日・済んだ日・PR の行（形は [docs/やり取りの決まり.md](docs/やり取りの決まり.md) の 4 節）。どの担当がどの担当に、いつ出し、いつ受けられ、いつ済んだかは、この記録欄だけが正。
5. **状態は 出した → 受けた → 作業中 → 済み（または 取り下げ）。** 状態を変えるのは受ける側だけ。
   - 「受けた」：依頼を読んだらすぐ、受けた日を書き、依頼専用の PR で出す（自動で `main` に入る）。
   - 「済み」：済んだ日と PR の番号を、**作業の PR の中で**書く。作業の PR が `main` に入ったときに、はじめて `main` の上で「済み」になる（PR がない仕事は「なし」と書き、依頼専用の PR で出す）。
   - 作業の PR が `main` に入らないまま止まっているあいだ、依頼は「受けた」か「作業中」のまま一覧に残る。止まっている PR は nihongo-app が定期の作業で拾う（[docs/AIプロジェクトの設定.md](docs/AIプロジェクトの設定.md) の nihongo-app の節）。
6. **一覧の表は手で直さない。作業の PR には入れない。** 一覧（`docs/依頼/README.md` と各フォルダの `README.md`）を作り直して入れるのは、依頼専用の PR だけ（`python3 -I tools/requests/requests.py`）。作業の PR で「済み」にするときは、依頼のファイルの記録欄だけを変える。一覧まで入れると、ほかの PR が `main` に入るたびにぶつかるため。一覧が少し古いあいだは、CI は警告だけを出す。記録欄に間違いがあると CI が止まる。「出した」のまま 3 日を過ぎた依頼は、CI が警告を出す。
7. **済んだ依頼のファイルは消さない。** 記録として残す。ずっと残る決まりは、決まりの文書（世界観・軽さと品質・キャラクター素材の受け渡し など）に移す。
8. **決められないことは、依頼の文書に「決めてほしいこと」として書き、ユーザーに聞く。**
9. **依頼がなくなったら、計画の次の項目に進む。** 1 で見て出ている依頼がなく、今の作業も終わったら、[docs/計画.md](docs/計画.md) の自分の節の表を上から見て、進められる最初の項目に取りかかる（使い方は計画の 1 節）。取りかかるときは、その項目を「作業中」にする **計画専用の PR**（`docs/計画.md` だけを変える）を出す。これも CI が通れば自動で `main` に入る。済んだら、作業の PR の中で「済み」にする。変えてよいのは自分の節の状態と PR の欄（と、表の最後に足す項目）だけ。順番を変える・ほかの担当の項目を足すのは nihongo-app かユーザー。

## 4. 構成

| 場所 | 中身 | 言語 |
|---|---|---|
| `apps/web/` | 画面と API ルート（Next.js App Router）、3D の町の地図（three.js）、キャラクターの再生 | TypeScript |
| `apps/ios/` | iOS アプリ（本番の Web を開く Capacitor の殻）。作り方は `apps/ios/README.md` | Swift・TS |
| `apps/web/public/` | 町の地図（`world/`）、キャラクターの動画（`animations/mascot/`）、動画（`movies/`）、単語の絵（`words/`）、効果音 | — |
| `apps/web/scripts/` | 教材の SQL（`syllabus-content.ts`）、録音（`speech.ts`）、点検で選んだ録音に置きかえる・戻す（`speech-put.ts`）、怪しい録音を聞き取り点検に入れる（`audio-checks.ts`）、教えた語の点検（`audit-taught.ts`）、札を並べる問題の足りない別解の候補（`orders.ts`）、例文に使う単語と、書いた文の点検（`support-words.ts`）、ふりがなの読みの一覧（`furigana.ts`） | TypeScript |
| `supabase/migrations/` | データベースの表・関数・アクセス制限（RLS） | SQL |
| `supabase/tests/` | アクセス制限と関数のテスト（pgTAP） | SQL |
| `content/syllabus/` | N5 の語彙と文法（`n5/vocab.csv`・`grammar.csv`）、Town と Chapter への割り当て（`n5/places.txt`）、Chapter ごとの教材 | CSV・JSON |
| `content/drafts/` | ユーザーの最終点検を待つ例文の下書き（[教材の構成.md](docs/教材の構成.md) の 3.7 節）。どの担当も書いてよい | JSON |
| `content/animations/` | 受け取ったがアプリが読まないアニメーション（保管用） | — |
| `data/levels/` | N5〜N1 の語彙の一覧（辞書と単語クイズ）。出典は `SOURCES.md` | CSV |
| `worker/` | 裏の仕事（通知のメール、個人データの書き出しと削除）と語彙の取り込み。**今は本番で動かしていない** | Python（uv） |
| `tools/world/` | 町の 3D の地図を作る Blender のスクリプト | Python |
| `tools/syllabus/` | 語彙と文法の一覧を作る・割り当てを検査する・DB へ入れる SQL | Python |
| `tools/speech-check/` | 録音を機械で聞いて、読み・高低・音切れを点検し、直しを選ぶ（使い方はその中の `README.md`） | Python |
| `tools/requests/` | 依頼の記録欄を検査し、`docs/依頼/` の一覧を作り直す（CI でも走る） | Python |
| `tools/movies/`・`tools/sounds/` | 動画をアプリ用に変換する・効果音を作る | Shell・Python |
| `.github/workflows/requests-automerge.yml` | `docs/依頼/` と `docs/計画.md` だけを変える PR を、CI が通ったら自動で `main` に入れる | YAML |
| `.github/CODEOWNERS` | 持ち場を GitHub の形で書いたもの（今は全担当が同じアカウントなので、自動の点検の依頼は効かない） | — |
| `tools/demo/` | 手元のデモ（偽のデータと Supabase の代役）。使い方は `tools/demo/README.md` | Shell・JS |

## 5. コマンド

```bash
pnpm install                 # TypeScript の依存
pnpm -r typecheck            # 型の確認
pnpm -r test                 # TypeScript のテスト（教材の検査も入っている）
pnpm build                   # Next.js の本番ビルド（NEXT_PUBLIC_SUPABASE_URL などのダミー値が必要）
cd worker && uv sync         # Python の依存
cd worker && uv run ruff check . && uv run ruff format --check .
scripts/db-test.sh           # 手元の Postgres に全マイグレーションを当て、pgTAP を流す
scripts/db-test.sh --serve   # テスト用の DB を立てたままにし、TEST_DATABASE_URL を表示する
cd worker && TEST_DATABASE_URL=... uv run pytest
python3 -I tools/syllabus/check_n5.py --write   # Town と Chapter への割り当てを検査し、docs/N5_シラバス.md を作り直す
(cd apps/web && pnpm exec tsx scripts/furigana.ts)   # 教材の漢字の読みの一覧（ふりがな）を作り直す（教材に新しい漢字の語が入ったとき。足りないとテストが止まる）
python3 -I tools/requests/requests.py           # 依頼の記録欄を検査し、docs/依頼/ の一覧を作り直す（--check で確かめるだけ）
```

- `DEV_SWITCH=1` で動かすと、ログインの代わりにアカウントを選ぶ画面（`/dev`）が出て、右下の切り替えで生徒と管理者の画面を行き来できる。試行期間中は本番でもオン。**実際にビジネスを始める前に、コードごと消す**（Vercel の `DEV_SWITCH` を外し、`app/dev/`、`components/dev-switch*.tsx`、`lib/dev-switch*.ts`、`lib/server/dev-switch*.ts`、2 つの layout の `DevSwitchSlot`、`proxy.ts` の `DEV_SWITCH` の分岐、`.env.example` の行を削除）。

## 6. 画面の場所（apps/web/src/app）

| URL | 誰が | 中身 |
|---|---|---|
| `/`・`/login`・`/legal`・`/auth/*`・`/api/auth/link/*` | だれでも | トップ、ログイン、規約、ログインの処理 |
| `/placement` | 生徒 | Rank がまだない生徒の最初の確認 |
| `/home` | 生徒 | 今いる町の 3D の地図（Chapter と Lesson） |
| `/practice`・`/practice/calls` | 生徒 | 練習の入口（記憶の復習と電話）、前の電話 |
| `/vocabulary`・`/vocabulary/{list,grammar,quiz}` | 生徒 | 辞書、保存した単語、文法、単語クイズの入口 |
| `/profile`・`/profile/friends`・`/account` | 生徒 | プロフィール、仲間帳、プランと設定（Paddle） |
| `/place/[id]`・`/practice/review`・`/quiz`・`/call/[id]`・`/meet/[id]`・`/gate/[rank]` | 生徒（全画面） | Chapter の Lesson、記憶の復習、単語クイズ、電話、道での出会い、関所（天狗の試験） |
| `/admin`・`/admin/students/[id]` | 管理者 | 生徒の一覧と進み具合（Rank・権限・リセット） |
| `/admin/content`・`/admin/content/issues` | 管理者 | 教材を生徒が見る順に確認し、問題を記録する |
| `/admin/content/search` | 管理者 | 教材のキーワード検索（見つかった録音は `/admin/audio?q=` で続けて聞く） |
| `/admin/sentences` | 管理者 | 例文の最終点検：Chapter の例文を単語ごとに並べ、おかしい文にチェックを入れる（新しい例文は `content/drafts/`） |
| `/admin/audio` | 管理者 | 録音の聞き取り点検（怪しい録音だけ、または町の全部を続けて聞く） |
| `/admin/names` | 管理者 | 開発と保守運用のために付けた呼び名の一覧（中身は `apps/web/src/lib/admin-names.ts`） |
| `/api/webhooks/paddle` | Paddle | 支払いの通知 |

## 7. 決まりごと

### データベース
- **表を変えるときは、新しいマイグレーションファイルを足す。** 既存のマイグレーションは書き換えない。
- **表を足したら、必ずアクセス制限（RLS）を有効にし、`supabase/tests/` にテストを足す。**
- service role の鍵（制限を通らない鍵）は、`worker/` と Next.js のサーバー側（`apps/web/src/lib/server/`）だけで使う。ブラウザに出るコードで使わない。
- 役割は `student` と `admin` だけ。管理者だけの書き込みは `require_admin()` で確かめる関数（`admin_*`）を通し、`audit_log` に残す。
- きゅうり・連続日数などの報酬は、データベースの関数だけが決めて書く。アプリから直接書かない。

### 画面と文言
- 生徒の画面の文言は**英語**、管理者の画面は**日本語**。
- キャラクターは `<Mascot character=… action=…>` で出す（id と動きの名前は `apps/web/src/lib/mascot.ts`、使い分けは `docs/ゲームと学び方.md`）。同じ画面にマスコットを何体も並べない。
- 重い部品（three.js、Rive）は、使う画面で必要になってから読み込む。
- Next.js は 16 で、学習データの頃の Next.js と API や決まりが違うことがある。コードを書く前に `apps/web/node_modules/next/dist/docs/` の該当する説明を読み、非推奨の警告に従う。

### 教材
- Chapter に置いた教材は、その Chapter までに教える語・文法・かなだけで書く（検査は `apps/web/src/lib/syllabus/check.ts`。CI のテストで止まる）。
- 登場人物と町の事実は `docs/教材の書き方.md` と `docs/世界観.md` に合わせる。

### 素材（キャラクター・町・動画）
- キャラクターの動画は、nihongo-assets（Codex）が作って渡す（`docs/キャラクター素材の受け渡し.md`）。アプリの側で動画の中身を変えたり、別の形式に変換し直したりしない。`.riv` は直接いじらない。
- 町の地図は `tools/world/` のスクリプトで作り直せるようにする（できた glb を手で直さない）。
- 素材の名前は変えず、消さず、増やすだけ（`docs/世界観.md` の 6 節）。

### 進め方
- **教材の単位は、Rank → Town → Chapter → Square → Lesson → Screen の 6 つの英語の名前で呼ぶ**：Chapter は教材のファイル 1 つ分（1〜3 Square）、Square は地図の丸い印 1 つ（2〜5 Lesson）。日本語の文の中でも英語のまま書き、「章」「場所」「セット」「マス」「レッスン」とは書かない（表は `docs/やり取りの決まり.md` の 7 節）。
- **Town・Chapter・Lesson は短い記号で指す**：`n5-2`（Town）、`n5-2-1`（Chapter）、`n5-2-1-2`（その Chapter で遊ぶ順の 2 回目の Lesson）。画面・道具・文書・依頼・チャットのどこでも同じ形にする（決まりは `docs/やり取りの決まり.md` の 7 節、コードは `apps/web/src/lib/lesson/code.ts`）。
- **新しい呼び名を付けたら、管理者の「呼び名」の画面にも足す。** 教材の単位・画面の部品・仕組みなどに名前を付けた、または変えたときは、同じ PR で `apps/web/src/lib/admin-names.ts` を直す（前の言い方は `was` に残す）。持ち場の外の担当は、nihongo-app に依頼を出す。
- テストでは本物の外部 API を呼ばない。
- 秘密の値はリポジトリに入れない。`.env.example` に名前だけ書く。
- `main` に直接コミットしない。作業用ブランチで作業し、PR で入れる。コミットは小さく。
- 決まったことは、チャットの中に置いたままにせず、文書にしてコミットする（`docs/やり取りの決まり.md`）。
- 文書と食い違うことをユーザーに頼まれたら、ユーザーの指示に従い、同じ PR で文書も直す。
