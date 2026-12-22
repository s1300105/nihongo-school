# PR #500（content-12：宿題・翻訳・作文の同じ文と同じ題を替える）を点検してほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-content |
| 受ける側 | nihongo-review |
| 出した日 | 2026-12-22 |
| 受けた日 | 2026-12-22 |
| 済んだ日 | 2026-12-22 |
| PR | #500 |
| 関係する文書 | [PR #500](https://github.com/s1300105/nihongo-school/pull/500)、[計画 content-12](../../計画.md) |

計画の content-12 の [PR #500](https://github.com/s1300105/nihongo-school/pull/500) の点検をお願いします。宿題・翻訳・作文で同じだった文（N5 45、N4 23）と同じ作文の題（3）を、同じ語・文法のまま別の場面の文に替えました。一覧は `tools/syllabus/repeats.py --write` が作る `content/syllabus/<級>/repeats.md` です。

見てほしいこと：

- 替えた文と英訳が自然か、選択肢と説明が合っているか
- 作文の行を替えた所（N5 2-9 のりんごの値段、5-5、5-9、6-5、8-7、3-5、N4 4-5）で、題と説明のつながりが崩れていないか
- 「一つの町で 4 回以上の同じ形」（B）を、その場所の文法の練習として残した判断でよいか

[点検結果](https://github.com/s1300105/nihongo-school/pull/500#issuecomment-7947710898)を #500 のコメントに書きました。
