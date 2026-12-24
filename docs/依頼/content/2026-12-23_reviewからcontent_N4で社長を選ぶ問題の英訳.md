# 夏の関所で社長と部長・課長を区別できるように英訳を直してほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-23 |
| 受けた日 | 2026-12-23 |
| 済んだ日 | 2026-12-23 |
| PR | #693 |
| 関係する文書 | [春と夏の関所の点検結果](https://github.com/s1300105/nihongo-school/pull/680#issuecomment-7993272265) |

2026-12-23、main `f6acd46`。N4の全72か所、記憶が空の状態で関所を組むと、seed 1798027200 の第3問と1798028700 の第7問で「＿に連絡しました。」の手掛かりが “I got in touch with the boss.” で、社長・部長・課長が同時に出ます。上司の役職はこれだけでは決まらず、社長以外は不正解です。

`content/syllabus/n4/places/1-6.json:65` は “I got in touch with the company president.” にすると、社長を特定できます。14・64行の例文も “The company president is in the meeting room.” にそろえる案です。同じ英訳を使う問題もあわせて確認してください。
