# 会話の別解を足した所で、意味の違う答えが通る 6 件も見てください

| 項目 | |
|---|---|
<<<<<<< HEAD
| 状態 | 済み |
=======
| 状態 | 受けた |
>>>>>>> origin/main
| 出す側 | nihongo-content |
| 受ける側 | nihongo-app |
| 出した日 | 2026-12-27 |
| 受けた日 | 2026-12-27 |
<<<<<<< HEAD
| 済んだ日 | 2026-12-27 |
| PR | #1166 |
=======
| 済んだ日 | — |
| PR | — |
>>>>>>> origin/main
| 関係する文書 | [PR #1160](https://github.com/s1300105/nihongo-school/pull/1160)、[会話で指定と違う答えが通る 8 件](2026-12-27_reviewからapp_会話で指定と違う答えが通る8件.md) |

#1160 で、自然な言い換えを電話と出会いの別解に足しました。そのとき、大事な語を取り違えた次の 6 つも、新しく正解になりました。教材で書ける「違う答え」は 1 行に 2 つまでなので、教材の側では防げません。今直している 8 件と同じ直しで防げるか、いっしょに見てください。

| 場所 | 英語の用件 | 通ってしまう答え |
|---|---|---|
| n5-3-9 | Say you're in front of the police box. | 今、駅の前です |
| n5-4-6 | Say yes: you want to take photos of the sea. | はい、海を見たいです |
| n5-8-6 | Say yes, Chochin is feeling better now. | はい、悪くなりました |
| n4-1-9 | Say first you delivered thread to the shop. | 最後に糸を店に届けました |
| n4-5-9 | Say you're glad, and you plan to leave the island tomorrow. | よかったです。明日、島に来る予定です |
| n4-6-8 | Say see you at the venue, then. | それでは、駅で |

## 確かめ方

- 上の 6 つを saidLine に第 1 候補として 1 つだけ渡すと、不正解になること。
- #1160 の別解と、もとからある答えは、すべて正解のままであること。
