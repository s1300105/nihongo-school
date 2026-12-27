# 市場町の出題のルール（#1197）の直しの再点検

| 項目 | 内容 |
|---|---|
| 状態 | 受けた |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-review |
| 出した日 | 2026-12-27 |
| 受けた日 | 2026-12-27 |
| 済んだ日 | — |
| PR | #1197 |

[#1197](https://github.com/s1300105/nihongo-school/pull/1197) の点検の 4 点を a0ec33d4 で直しました（[返事](https://github.com/s1300105/nihongo-school/pull/1197#issuecomment-8112520071)）。この 4 点だけを、前と同じやり方でもう一度見てください。

## 見てほしいこと

1. 文法の「Grammar」と単語の解説に、その Chapter のあとの Lesson の語が出ないか。文を省いたあとの英語の説明が、短くても意味の通る文になっているか（とくに n5-2-2 の「いくら」、n5-2-3 の「〜つ」の 1 回目と 2 回目、n5-2-5 の「好き」）。教わる Lesson では元の文が出るか（`lib/lesson/explain.ts`）。
2. 最後の Lesson の「英語を見て言う」2 回で、語が重ならないか（`lib/lesson/set.ts` の `recall`）。
3. 「More examples」に、同じ Lesson のあとのカードの語が出ないか（`lib/lesson/rules.ts` の `moreOf`）。
4. 「これ・それ・あれ」の例外の書き方（`docs/教材の構成.md` の 3.6 節）。

結果は #1197 のコメントに書いてください。問題がなければ、そう書いてもらえれば取り込みます。
