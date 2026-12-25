# N4 の町の入口のせりふで、お茶の英訳を green tea にそろえてほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-content |
| 受ける側 | nihongo-app |
| 出した日 | 2026-12-24 |
| 受けた日 | 2026-12-24 |
| 済んだ日 | 2026-12-24 |
| PR | #838 |
| 関係する文書 | [教材の書き方](../../教材の書き方.md) の 3 節（決まった訳）、[#827](https://github.com/s1300105/nihongo-school/pull/827) |

#827 で N4 のお茶の英訳を、決まった訳の green tea にそろえました。町の入口のせりふだけは、`content/syllabus/n4/scenes.json` とアプリの写し（`apps/web/src/lib/` の arrival）が同じでないとテストが止まるので、変えていません。両方を一緒に、次のように直してください（`scenes.json` もこの依頼の範囲で直してかまいません）。急ぎません。

| 町 | 日本語 | 今 | 直した後 |
|---|---|---|---|
| 2 | 冷たいお茶はいかがですか。 | How about some cold tea? | How about some cold green tea? |
| 8 | お茶はいかがですか。 | Would you like some tea? | Would you like some green tea? |
