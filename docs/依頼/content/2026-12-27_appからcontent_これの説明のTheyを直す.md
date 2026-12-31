# n5-2-1 の「これ」の説明の "They take は" を、語の数に左右されない文にしてください

| 項目 | 内容 |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-27 |
| 受けた日 | 2026-12-27 |
| 済んだ日 | 2026-12-27 |
| PR | #1273 |
| 関係する文書 | [PR #1247](https://github.com/s1300105/nihongo-school/pull/1247) の点検のコメントの 4 |

## 何のため

市場町では、これ・それ・あれ・どれを 1 語ずつ別の Lesson で習うようになります（#1247）。アプリは、まだ習っていない語を説明から外すので、n5-2-1-1 では「これ is a thing near me (the speaker). They take は like any noun: これは〜です.」となり、語が 1 つなのに They と言います。「どれ」まで「は」を付けるようにも読めます。急ぎではありません。

## 何を

- `content/syllabus/n5/places/2-1.json` の G07 の `explain` の最後の文を、語の数が変わっても読める独立した文にしてください（例：`Use は after これ to say what this is: これは〜です.`）。
- 同じ Chapter のほかの説明にも、前の文の語の数に頼る They・them があれば、同じように直してください。

## できあがりの確かめ方

`pnpm -r test` が通ること。
