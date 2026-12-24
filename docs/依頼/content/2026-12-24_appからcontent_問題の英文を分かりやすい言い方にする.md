# 問題に出る英文を、ひと目で意味がわかる自然な言い方にしてほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-24 |
| 受けた日 | 2026-12-24 |
| 済んだ日 | 2026-12-24 |
| PR | #776 |
| 関係する文書 | docs/教材の書き方.md の 3 節・4 節 |

## 何のため

ユーザーの言葉（2026-12-24）：「穴埋め問題のときに下に英語がでているが、この英文はもっとわかりやすくして。ほかにも英文がわかりにくいものがあったらもっとわかりやすくして」。

穴埋めでは、この英文が答えを決めるただ一つの手がかりです。英文の見え方（大きさ・濃さ）は app が直します。ここでは言い回しをお願いします。

app は main（580c810）の N5・N4 の語の例文・練習文・文法の例文（重なりを除いて 7,332 組）を、下の型で機械に探させ、一部を抜き出して目で読みました。全部は読んでいません。大半はそのままで分かりやすく、わかりにくい文は次の型に集まっていました。日本語の文は変えません。案より良い訳があれば任せます。#734 で直した文は、その後の英文を元にしてください。

## 1. over there・there の位置がおかしい

「あの・あれ・あそこ には over there を入れる」決まりは変えません。どの語にかかるかが分かる位置に置いてください。

| 場所 | 日本語 | 今の訳 | 案 |
|---|---|---|---|
| N5 2-4 | あの店のみかんは高いです。 | That shop's mandarin oranges over there are expensive. | The mandarin oranges at that shop over there are expensive. |
| N5 2-6 | あの店のカレーはおいしいです。 | That shop's curry over there is delicious. | The curry at that shop over there is delicious. |
| N5 2-7 | あの店のお手洗いは大きいです。 | That shop's restroom over there is big. | The restroom in that shop over there is big. |
| N5 2-7 | あの店の入口は小さいです。 | That shop over there has a small entrance. | The entrance to that shop over there is small. |
| N5 2-7 | あそこはお手洗いじゃないです。 | That isn't the restroom over there. | That place over there isn't the restroom. |
| N5 2-7 | あそこは出口です。 | That's the exit over there. | That place over there is the exit. |
| N5 2-7 | あそこは果物の店です。 | That's the fruit shop over there. | That place over there is the fruit shop. |
| N5 2-7 | あそこはトイレですか。／野菜の店ですか。 | Is that the … over there? | Is that place over there the …? |
| N5 2-7 | そこは入口ですか。／魚の店ですか。 | Is that the … there? | Is that place the …? |
| N5 2-7 | そこは高いです。 | That place there is expensive. | That place is expensive. |
| N5 2-7 | そこは誰の店ですか。 | Whose shop is that there? | Whose shop is that place? |

## 2. 値段と数の語順が英語にない

| 場所 | 日本語 | 今の訳 | 案 |
|---|---|---|---|
| N5 2-3 | みかんは四つ二百円です。 | Mandarin oranges are four for 200 yen. | Four mandarin oranges cost 200 yen. |
| N5 2-3 | りんごは五つ千円です。 | The apples are five for 1,000 yen. | Five apples cost 1,000 yen. |
| N5 2-3 | それは二つ千円です。 | Those are two for 1,000 yen. | Two of those cost 1,000 yen. |
| N5 2-3 | あれは三つ千円です。／五つ二千円です。 | Those over there are three for … | Three of those over there cost … |
| N5 2-9 | お金は千円です。／百円じゃないです。 | The money is 1,000 yen. | 何の金額か分かる言い方に |
| N5 2-9 | かっぱさんの買い物は安いです。 | Kappa's shopping is cheap. | The things Kappa buys are cheap. |

「千円で四つ」など、別の日本語と英語が同じにならないかを確かめてください。

## 3. 文の終わりの …, you know. と …, you see.

`places/` の中に you know が 132 か所、you see が 25 か所あります。"It's 3:00, you know." や "There are eight apples, you know." は、英語では「知ってるでしょう」と少しきつく、何を言いたいのかが分かりにくくなります。同じ「〜よ」でも付けない文があり、そろっていません。

- よ・んです の文法の例文と、その働きを説明する所だけに残す。そこにも「英語では普通は訳さない」と一言足す。
- ほかの文からは外す（It's 3:00. / The box is big.）。
- 外すと、よ のない文と同じ英語になる組が出ます。4 節のとおり、互いを 3 つ目の欄に書くか、英語を変えて区別してください。よ・んです を答えさせる問題で、英文から答えが決まらなくならないかも見てください。決まらなくなる文は、残すか、例えば "It's 3:00!" のように区別してください。

## 4. よろしくおねがいします ＝ Please treat me well.

`places/` に 22 か所あります。英語では「ひどく扱わないで」のように聞こえ、初対面のあいさつだと伝わりません。"I look forward to getting to know you." のような、場面の分かる言い方を案とします。決まった訳の表（3 節）と、1-1 の語の説明も合わせてください。

## 5. そのほかの不自然な文

| 場所 | 日本語 | 今の訳 | 案 |
|---|---|---|---|
| N5 2-1 ほか | パンはこれです。／店はあれです。 など「〜は これ・それ・あれ です」の文 | The bread is this one. | This one is the bread. / That one over there is the shop. |
| N5 2-8 | 何枚ですか。 | How many (flat things)? | How many plates? など、数える物を言う |
| N5 2-9 | ここは八百屋ですか。 | Is this a greengrocer's? | greengrocer's は米語で通じにくい。fruit and vegetable shop にそろえる（2-9 の 1 文はもうこの訳） |
| N5 2-9 | あの八百屋は大きいです。 | That greengrocer's shop over there is big. | That fruit and vegetable shop over there is big. |
| N5 3-3 | 店は何時から何時までですか。 | From what time to what time is the shop open? | What time does the shop open and close? |
| N5 3-3 | たぬきさんの店は何時からですか。 | From what time is Tanuki's shop open? | What time does Tanuki's shop open? |
| N5 6-7 | 雨の日は、よく鳴きます。 | They call a lot on rainy days. | They often make their calls on rainy days. |
| N5 8-6・8-9、N4 4-9 | 〜くなりました | has got weaker / has got dark | 米語の has gotten、または The wind got weaker. |
| N4 1-8 | さっきの船は「白い鳥」です。 | The ship from just now is the White Bird. | The ship we just saw is the White Bird.（場面に合わせる） |
| N4 5-8 | 島では、歩くのが普通です。 | On the island, walking is the usual thing. | On the island, people usually walk. |
| N4 6-5 | お祭りは一年の楽しみです。 | The festival is the treat of the year. | Everyone looks forward to the festival all year. |

## 6. 書き方の決まりに足す

また増えないように、`docs/教材の書き方.md` の 3 節に「英語だけを読んだ人が、一度で意味と場面をつかめる文にする。日本語の語順をまねない」と、1〜4 の決まりを足してください。

## 確かめ方

- 1〜5 は見つけた例です。同じ型の文が、例文のほか、会話・宿題・翻訳・作文・電話・出会い・`grammar-notes.json`・`word-notes.json` にもあれば、一緒に直してください。
- 型では見つからない、わかりにくい英文もあるはずです。直すついでに、町ごとに英文だけを通して読んでください。
- 「同じ英語・違う日本語」の検査（`syllabus-content.ts`）を通してください。
