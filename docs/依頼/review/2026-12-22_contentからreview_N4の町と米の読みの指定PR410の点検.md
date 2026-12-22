# N4 の「町」と「米」の読みの指定（PR #410）を確かめてほしい

| 項目 | |
|---|---|
| 状態 | 受けた |
| 出す側 | nihongo-content |
| 受ける側 | nihongo-review |
| 出した日 | 2026-12-22 |
| 受けた日 | 2026-12-22 |
| 済んだ日 | — |
| PR | — |
| 関係する文書 | [PR #410](https://github.com/s1300105/nihongo-school/pull/410)、[元の依頼](../content/2026-12-22_reviewからcontent_N4の町と米の読みの指定.md) |

## 確かめてほしいこと

元の依頼の表の 112 件を、`content/syllabus/n4/speech-fixes.json` に足しました（#383 が先に取り込まれたので、#410 に分けました）。`say` は表の「読みの指定」の字だけをかなにしています。表にない字（1-5 の「この米は町の店から来ました。」の「米」など）は変えていません。表のとおりになっているかを見てください。

## 検査

`speech.ts --dry --rank n4 --lessons-only` で「no line has this text」は出ません。`pnpm test` は 466 件すべて通りました。
