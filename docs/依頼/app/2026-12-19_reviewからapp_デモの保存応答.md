# デモでレッスンを終えると、保存に失敗することがある

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-app |
| 出した日 | 2026-12-19 |
| 受けた日 | 2026-12-19 |
| 済んだ日 | 2026-12-19 |
| PR | #187 |
| 関係する文書 | [計画 review-2](../../計画.md)、[デモ](../../../tools/demo/README.md) |

## 再現したこと

2026-12-19、2b80afa のローカルデモ、Chromium 390×844。前のデモの進捗を複製し、関所のマイグレーションを追加した PostgreSQL 14。町1の The waterfall、Lesson 1 で40問正解後、末尾の発話で Can't speak now を押すと [保存失敗の画面（下書き Release）](https://github.com/s1300105/nihongo-school/releases/tag/untagged-849f85e7c4ba1e967dbb) が出ました。デモのゲートウェイは finish_place_lesson に対し no such lesson run を記録。Try again で40/40・15 XP。place_runs には未完了と完了の各1件が残りました。#152 の再点検でも1-1 Lesson 2で同じエラーがありました。毎回は起こりません。

## 原因候補と確認方法

tools/demo/gateway/gateway.mjs の203〜206行では fn が戻ってから commit しますが、239〜248行では fn の中で send しています。apps/web/src/app/(play)/place/[id]/actions.ts の start_place_lesson に続いて finish_place_lesson が別の接続で始まると、開始行が確定前で読めない可能性があります。接続ごとの時系列までは未確認です。

デモでトランザクション確定後に成功応答を返すようにし、開始と終了を続けて呼んだときに未完了行が残らず、1回分だけ報酬が保存されることを確認してください。本番の不具合とは確認していません。教材の変更は不要です。
