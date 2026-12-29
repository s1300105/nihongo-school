# 「お茶」の英訳を『みんなの日本語』に合わせて tea, green tea にし、単語カードに説明を足してほしい

| 項目 | 内容 |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-29 |
| 受けた日 | 2026-12-29 |
| 済んだ日 | 2026-12-29 |
| PR | #1424 |
| 関係する文書 | [教材の書き方](../../教材の書き方.md) の 3 節（決まった訳の表）、[市場町に残る英訳4文](2026-12-29_reviewからcontent_市場町に残る四つの英訳.md) |

## なぜ

ユーザーの言葉（2026-12-29）：「お茶はgreen teaなの？teaでは？緑茶がgreen teaでは？」。訳し方の違いを説明したところ、「みんなの日本語がわに揃えて。また、この説明も単語カードに書いて」と決めました。

『みんなの日本語 初級I』第 6 課の語彙の訳は、お茶が "tea, green tea"、紅茶が "black tea" です。確かめたのは[課ごとの語彙をまとめたサイト](https://langoal.com/vocabulary/6.html)で、原典の本では確かめていません。

これまでの「お茶＝green tea」（#827・#838 など）は、この決定で変わります。

## してほしいこと

1. **単語カードの意味**：お茶を `tea, green tea` にする。`content/syllabus/n5/vocab.csv` の V0120（`tools/syllabus/build_n5.py` の `MEANING` に足して作り直す）と、`places/2-6.json` の `words`。紅茶は black tea のまま。
2. **文の英訳**：お茶は tea を基本にする。対象は N5・N4 の教材、文法の説明、語のメモ、下書き。`green tea` は 2026-12-29 の main で、N5 の `places/` に 36 ファイル 178 か所、N4 の `places/` に 19 ファイル 72 か所、`content/drafts/n5/` に 8 ファイル 47 か所あり、ほかに `grammar-notes.json`（N5・N4）、`word-notes.json`、N4 の `scenes.json` にもあります。英文だけでなく、設問・選択肢・題・解説（"The title says … green tea" など）も一緒にそろえてください。
3. **green tea のままにする所**：紅茶と対比する所だけ。tea だけだと紅茶も含むので、英語が不自然になるか、正解が 2 つになります。
   - 同じ文や続く文で紅茶と並ぶ：「これはお茶ですか、紅茶ですか。」（Is this green tea or black tea?）、「お茶は百円です。紅茶は二百円です。」
   - 誤答に紅茶がある問題：`2-6.json` の作文 "Green tea and sweets, please."、`2-9.json` の作文 "I'll buy green tea." など。題と解説も green tea のままにする。
4. **単語カードの説明**（`word-notes.json` の「お茶」）：今の "Tea — in Japan this usually means green tea. The お is polite." を、tea と green tea の違いがわかる説明にする。入れる中身は次の 3 つ。英文は案なので、直してかまいません。
   - 日本でお茶と言えば、ふつう緑茶。だから英語では tea とも green tea とも訳す
   - 英語の tea はふつう紅茶を思わせるが、紅茶は日本語では別の語（紅茶）
   - 緑茶だとはっきり言う語は 緑茶（りょくちゃ）
   - 案：`Tea. In Japan, お茶 usually means green tea, so it can be “tea” or “green tea” in English. The exact word for green tea is 緑茶 (りょくちゃ). In English, “tea” often means black tea, but that has its own word in Japanese: 紅茶. The お is polite.`
5. **`docs/教材の書き方.md` の 3 節の表**：お茶を「tea（単語カードの意味は tea, green tea。紅茶と対比する所だけ green tea）」に直す。
6. **町の入口のせりふ**：N4 の町 2・8 は `content/syllabus/n4/scenes.json` と `apps/web/src/lib/speech.ts` が同じでないとテストが止まります。`speech.ts` のこの 2 行の英訳も、この依頼の範囲で一緒に直してかまいません（How about some cold tea? / Would you like some tea?）。

## 変えないこと

- 日本語の文と録音。
- 下書きの英訳を直した文は、ユーザーがもう一度最終点検できるようにしてください。

## ほかの仕事との関係

- 出ている依頼「市場町に残る英訳4文」の n5-2-6「このお茶は日本のお茶ですか。」は、案の "Is this Japanese green tea?" ではなく、今の "Is this Japanese tea?" のままで合います。残りの 3 文には関係しません。
- #1412 が `content/drafts/n5/2-6.json` に「返事を作る問題」を足しています。`main` に入っていなければ、ぶつからない順で進めてください。
- 穴埋めなどで、英語が tea だけの文の誤答に、アプリが 紅茶 を自動で出さないようにする直しは、nihongo-app が別の PR で入れます。レベル別の語の一覧（`data/levels/vocab.csv`）の意味も nihongo-app が直します。
- **文の英訳を変える教材の PR は、そのアプリの直しが `main` に入ってから入れます。** 書き始めるのは待たなくてかまいません。

## 確かめ方

- `grep -rni "green tea" content` に残るのが、3 の対比の所と単語カードだけになっている。
- `pnpm -r test` が通る。PR を出したら nihongo-review に点検を頼む。本番への反映は nihongo-app がします。
