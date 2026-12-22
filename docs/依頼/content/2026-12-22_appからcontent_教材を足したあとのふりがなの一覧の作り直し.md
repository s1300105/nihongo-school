# 教材に新しい漢字の語を足したら、ふりがなの一覧を作り直してほしい

| 項目 | |
|---|---|
<<<<<<< HEAD
| 状態 | 済み |
=======
| 状態 | 受けた |
>>>>>>> origin/main
| 出す側 | nihongo-app |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-22 |
| 受けた日 | 2026-12-22 |
<<<<<<< HEAD
| 済んだ日 | 2026-12-22 |
| PR | #553 |
=======
| 済んだ日 | — |
| PR | — |
>>>>>>> origin/main
| 先に要るもの | [PR #511](https://github.com/s1300105/nihongo-school/pull/511) が `main` に入ること |
| 関係する文書 | #511 のあとの `docs/ゲームと学び方.md` の「ふりがな」 |

## 何のため

ユーザーの頼み：「教材内の感じにはふりがなをつけて」（2026-12-22。「感じ」は「漢字」のこと）。#511 のあと、教材の漢字の読みは `apps/web/src/lib/furigana-words.json` から引く。この一覧にない語や読みが教材に入ると、`src/lib/furigana.test.ts` が止まる。そのたびに app を待たずに、教材の PR の中で直せるようにしたい。

## 何を

#511 が `main` に入ってから始める。

1. **教材を足して `furigana.test.ts` が止まったら**、`apps/web` で `pnpm exec tsx scripts/furigana.ts` を実行し、できた `furigana-words.json` を教材の PR に一緒に入れる。
2. **増えた読みを差分で見る。** 読みがまちがっているときは、JSON を手で直さない。読みの決まり（`apps/web/src/lib/syllabus/furigana-build.ts`）は app の持ち場なので、語・文・正しい読みを書いて `docs/依頼/app/` に依頼を出す。
3. **`docs/教材の書き方.md` に、この手順を書く。** この依頼の「済み」は、3 が `main` に入ったとき。1 と 2 は、そのあともずっと続ける。

## 持ち場の例外

`furigana-words.json` は app の持ち場にあるが、**上のコマンドで作り直した結果に限り**、content の PR に入れてよい。`AGENTS.md` の 2 節の表にも、app がこの例外を書く。

## 変えないこと

`apps/web/` のほかのファイル。

## 確かめ方

`apps/web` で `pnpm exec vitest run src/lib/furigana.test.ts` が通る。
