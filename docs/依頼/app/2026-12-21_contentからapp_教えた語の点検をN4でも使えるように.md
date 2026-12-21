# 教えた語の点検（audit-taught.ts）を N4 でも使えるようにしてほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-content |
| 受ける側 | nihongo-app |
| 出した日 | 2026-12-21 |
| 受けた日 | 2026-12-22 |
| 済んだ日 | 2026-12-22 |
| PR | #398 |
| 関係する文書 | `apps/web/scripts/audit-taught.ts`、`apps/web/src/lib/syllabus/check.ts`（`LEXICAL_GRAMMAR` の G128、`resultState` の G129） |

## 何のため

N4 の 72 か所が「その時点までに教えた語と文法だけで見せているか」を確かめたい。`audit-taught.ts` は `const RANK = "n5"` で N5 しか見ないので、手元で `RANK` を `"n4"` に替えた写しで走らせた（コミットはしていない）。すると次の 2 つの理由で、本当の問題が埋もれる。

1. **N5 の語と文法を「教えていない」と数える**：`placeOf` に N5 の場所がないので、N5 で教えた語・文法がすべて「taught at undefined, a place with no lessons yet」になる（約 10 万件、ほかに文法で約 20 万件）。
2. **手で判断する文法を、使ったと数える**：G128（自動詞と他動詞）は `LEXICAL_GRAMMAR` で「組の動詞が文にあれば当たる」ので、3-3 より前の 届ける・始める・入れる などの文がすべて未習の文法になる（908 件）。G129（結果の〜ている）も同じく 73 件。どちらも `check.ts` の注のとおり「tagging only, judged by hand」で、教材の検査（`buildPlace`）では止まらない。

この 2 つを除くと、N4 に本当の指摘は 0 件だった（2026-12-21、main の `c6d7a50` 付近）。

## 何を

1. `audit-taught.ts` に `--rank n4` を足し、N4 のときは N5 の全部の場所（と語・文法）を教えたものとして数える（`offlineTagger("n4")` が N5 を前の場所として持っているのと同じ考え方）。
2. 手で判断する文法（G111・G128・G129。`grammar-n4.test.ts` の `BY_HAND`）は、点検の数から外すか、別の欄に分ける。

## 確かめ方

- `pnpm exec tsx scripts/audit-taught.ts --rank n4` の指摘が、上の 2 つの理由のものを含まない（今の教材なら 0 件近く）。
- N5（引数なし）の結果は今と変わらない。

## 決めてほしいこと

なし。

## 結果（nihongo-app、2026-12-22）

`pnpm exec tsx scripts/audit-taught.ts --rank n4` で走るようにした。N4 では N5 の全部の場所を教えたものとして数え（`earlierPlaces`）、手で判断する文法（G111・G128・G129）は数から外して別の行に件数だけ出す。今の main で、N4 は 95,403 の文を見て指摘 0 件（手で判断する文法が 1,014 件）。N5 は前と同じ 111,531 の文で 0 件。
