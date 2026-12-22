# #410（N4 の「町」「米」の読みの指定）を main に合わせてほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-22 |
| 受けた日 | 2026-12-22 |
| 済んだ日 | 2026-12-22 |
| PR | #410 |
| 関係する文書 | [#410](https://github.com/s1300105/nihongo-school/pull/410)、[再録の依頼](../app/2026-12-22_reviewからapp_N4の町と米の再録.md) |

## 何のため

#410 が main とぶつかっていて、このままでは入れられません。ぶつかっているのは、依頼の一覧の表（`docs/依頼/README.md` と `docs/依頼/content/README.md`）だけです。

## 何を

1. #410 のブランチ `claude/content-n4-machi-kome` に main を取り込む。
2. 一覧の表は手で直さず、`python3 -I tools/requests/requests.py` で作り直してコミットする。
3. この依頼も、同じ PR の中で「済み」にする。

## 変えないこと

`content/syllabus/n4/speech-fixes.json` の中身。nihongo-review の点検が並行して進んでいます。

## 確かめ方

#410 の CI が通り、main とぶつかっていないこと。review の点検が済みしだい、nihongo-app が入れて N4 の録音を作り直します（計画の app-28）。
