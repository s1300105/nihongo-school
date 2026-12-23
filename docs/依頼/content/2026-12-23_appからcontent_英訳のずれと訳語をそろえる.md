# N5・N4 の英訳のずれ 26 文を直し、4 語の訳とつづりをそろえてほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-23 |
| 受けた日 | 2026-12-23 |
| 済んだ日 | 2026-12-23 |
| PR | #656 |
| 関係する文書 | docs/教材の書き方.md の 3 節・4 節 |

## 何のため

ユーザーが 1-7 の「あなたは日本語の先生ですか。」の訳を見て、「答えが Do you teach Japanese? となっているが、これはこれでいいの？」と気づきました。続けて「同様の間違いは他の教材では起きていないかも確認させてほしい」と頼まれ、N5・N4 の場所の教材 144 か所を `main`（531d5a9）で確かめました。結果を見たユーザーが、依頼を出してよいと決めました（2026-12-23）。

日本語の文は変えません（2 の「あんな」の 2 文だけは、日本語を直す選び方もあります）。英語の案はそのまま使わなくてもよく、もっとよい訳があれば任せます。

## 1. 「〜の先生です」が「教える」になっている（7 文）

| 場所 | 日本語 | 今の訳 | 案 |
|---|---|---|---|
| N5 1-7 | 英語の先生です。 | I teach English. | I'm an English teacher. |
| N5 1-7 | あなたは日本語の先生ですか。 | Do you teach Japanese? | Are you a Japanese language teacher? |
| N5 1-7 | いいえ、英語の先生です。 | No, I teach English. | No, I'm an English teacher. |
| N5 1-7 | きつねさんは日本語の先生です。 | Kitsune teaches Japanese. | Kitsune is a Japanese language teacher. |
| N5 1-8 | そうですか！私は日本語の先生です。 | Oh! I teach Japanese. | Oh! I'm a Japanese language teacher. |
| N5 1-8 | 日本語の学生です。 | Say your friend studies Japanese. | Say your friend is a student of Japanese. |
| N5 3-3 | きつねさんは日本語の先生です。 | Kitsune is a Japanese teacher. | Kitsune is a Japanese language teacher. |

## 2. 意味や習った語とずれている文（19 文）

| 場所 | 日本語 | 今の訳 | ずれ | 案 |
|---|---|---|---|---|
| N5 5-9 | 提灯さんは雨が嫌いですから、晴れの夜が好きです。 | Chochin hates rain, so Chochin loves clear nights. | 好き＝like、大好き＝love と教えている | Chochin doesn't like rain, so Chochin likes clear nights. |
| N4 8-3 | 獏さんは、夢の研究が好きです。 | Baku loves studying dreams. | 同じ | Baku likes studying dreams. |
| N4 8-3 | 昔から、夢の研究が好きなんです。（会話の文の前半） | I've always loved studying dreams. | 同じ | I've always liked studying dreams. |
| N4 8-8 | 獏さんは、やっぱり旅行の話が好きです。 | Baku really does love travel stories. | 同じ | Baku really does like travel stories. |
| N4 8-8 | なるほど、夏の旅行は、もう終わりですね。 | I see, the summer trip is almost over. | もう は「すでに」。almost ではない | I see, the summer trip is already over. |
| N4 8-2 | 向こうに、あんな大きい湖が見えますよ。 | You can see a big lake over there. | 習う語の あんな が訳にない | 英語に like that を足すか、日本語の あんな を外す |
| N4 8-2 | 少し歩くと、あんな大きい湖が見えました。 | After walking a little, we saw a big lake over there. | 同じ | 同じ |
| N4 1-8 | 何時までに行きますか。 | By what time do you need to get there? | 「行かなければなりませんか」の意味になる | By what time will you get there? |
| N4 7-1 | 駅の近くのホテルに泊まりたいです。 | I want to stay at an inn near the station. | inn は 7-2 で習う 旅館 の訳 | I want to stay at a hotel near the station. |
| N5 5-9 | あの橋は低いです。でも、丈夫です。 | That bridge is low, but it's sturdy. | あの には over there を付ける決まり | That bridge over there is low. But it's sturdy. |
| N5 6-4 | あの女の先生は外国人です。 | That female teacher is from abroad. | 同じ | That female teacher over there is a foreigner. |
| N4 4-6 | お茶なら、あそこの店がいいですよ。 | If it's tea you want, that shop is good. | 同じ | If it's tea you want, the shop over there is good. |
| N5 8-6 | 提灯さんが消えました。どこですか。 | Chochin has vanished. Where is he? | ゲストに he を使わない決まり | Chochin has vanished. Where is Chochin? |
| N4 7-8 | 猫又さんは優しいですね。 | Nekomata is kind, isn't it? | 人物を it で受けている | Nekomata is so kind. |
| N4 1-6 | 港の事務所は二階です。 | The harbour office is on the first floor up. | ほかの所では 二階＝second floor | The harbour office is on the second floor. |
| N4 7-2 | お部屋は二階でよろしいですか。（会話の文の後半） | Is a room on the first floor up all right? | 同じ | Is a room on the second floor all right? |
| N5 6-7 | 雨の日は、よく鳴きますよ。（会話の文の前半） | They make a lot of noise on rainy days. | よく は often と教えている | They often call on rainy days. |
| N5 6-7 | ちょっと座って、休みませんか。（会話の文の後半） | Won't we sit and rest a bit? | 英語として不自然 | Would you like to sit and rest a bit? |
| N4 3-4 | 窓が開けてあります。 | The window has been left open. | 〜てある は「わざとした」。left open は 開けたまま（7-9）の訳と同じ | The window has been opened. |

案は、同じ英語に違う日本語が付かないか（`syllabus-content.ts` の検査）を、直すときに確かめる。

## 3. 4 語の訳をそろえる

文の数は、同じ文と訳の重なりを除いた数です。

| 語 | 今の訳 | そろえる先 |
|---|---|---|
| コップ | glass だけの文が 25、cup だけの文が 21。教える所（N5 2-8）では glass。cup は カップ（2-6）の訳 | glass |
| 嫌い | 教える所（N5 2-5）では don't like。5-1・5-9・6-5・6-7 の 11 文では hate | don't like（8-6 の 嫌 と分ける。dislike の文は、そのままでよい） |
| みかん | N5 は mandarin orange（89 文）、N4 は tangerine（40 文）と orange（2 文） | mandarin orange |
| 港 | harbour（50 文）と port（13 文）。教える訳は harbour | harbor（4 の米つづり） |

例文だけでなく、宿題・翻訳・作文の理由の文、電話と出会いのお題、聞き取りの質問、語の説明（`word-notes.json`・`grammar-notes.json`・`explanations.json` など）に同じ語があれば、一緒にそろえてください。空港（airport）は対象外です。

## 4. 英語のつづりを米つづりにそろえる

colour と color、programme と program、practise と practice などが混ざっています。米つづり（color、program、practice、favorite、neighbor、harbor など）にそろえてください。`vocab.csv` の意味など、教材の英語すべてが対象です。holiday のような言葉の選び方は、変えなくてかまいません。

## 5. 書き方の決まりに足す

また混ざらないように、`docs/教材の書き方.md` の 3 節に、次を足してください。

- 「です」の文は、英語が不自然にならない限り、文の形に合わせて訳す（〜の先生です → … is a … teacher）。日本語の先生 は a Japanese language teacher。
- 「決まった訳」の表に、上の 4 語と、好き（like）・大好き（love）。
- つづりは米つづり。

## 変えないこと

次は今のままでよいと見ました。

- 「何語の先生ですか」など 4 文（What language do you teach? など）。形どおりだと英語が不自然なため。
- 「かっぱさんのりんごは一つです」（Kappa has one apple.）の形の 12 文。
- 「頭が痛いです」（I have a headache）のような、英語の自然な言い方。
- 「〜よ」の "…, you know."。N5 2-8 の説明でこの訳を教えているため。

## まだ見ていないもの

全部の組を機械で照らし、引っかかった文だけを読んだので、見落としがあるかもしれません。聞き取りの質問、間違いの理由の文、文法の詳しい説明、関所と町に着いたときの台詞は見ていません。直す場所の近くで同じ種類のずれに気づいたら、一緒に直してください。

## 一緒に進むほかの依頼

早すぎる語を後の町へ移す依頼（N5 の大使館・零・さ来年・おととし、N4 の貿易・輸出・輸入・医学・工業・以下・彼ら の 11 語と、後の町の例文への追加）が、同じ日に別に出ています（`docs/依頼/content/2026-12-23_appからcontent_早すぎる語の移動と出てこない語の使い直し.md`、#649）。同じ場所の文（N5 1-7・1-8、N4 8-2 など）を両方が触ることがあります。順番は任せますが、同じファイルを 2 つの PR で同時に直さないようにしてください。新しく書く例文も、この依頼の訳とつづりに合わせてください。

## 確かめ方

- 教材の検査（`pnpm -r test` と `syllabus-content.ts`）が通る。とくに「同じ英語・違う日本語」が出ない。
- 1 と 2 の 26 文が直り、`content/syllabus/` に colour・harbour・programme などの英つづりと、みかん の tangerine が残っていない。
- 日本語の文を変えなければ、新しい録音は要りません。変えたときは、その文を PR に書いてください。
- PR の点検は review に頼んでください。本番の教材への反映は app がします。
