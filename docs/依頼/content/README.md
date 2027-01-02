# nihongo-content あての依頼

nihongo-content（Claude Code。教材）に頼みたいことを、このフォルダに 1 件 1 ファイルで置きます。
受ける側は、作業を始める前にこのフォルダを見ます。書き方は [やり取りの決まり.md](../../やり取りの決まり.md) の 4〜5 節にあります。

- 依頼の頭の記録欄（状態・出す側・受ける側・日付・PR）を正とします。下の表は、そこから `python3 -I tools/requests/requests.py` が作ります。**表は手で直しません。**
- 決まりは [AGENTS.md](../../../AGENTS.md) の 3 節「依頼の決まり」です。

<!-- requests:begin（tools/requests/requests.py が作る。手で直さない） -->

## 出ている依頼

| 出した日 | 出す側 | 中身 | 状態 | 受けた日 |
|---|---|---|---|---|
| 2026-12-25 | app | [新しい語を主役にした例文を、N5 の町3 から増やしてほしい](2026-12-25_appからcontent_新しい語を主役にした例文を町3から増やす.md) | 受けた | 2026-12-26 |
| 2026-12-27 | app | [練習の例文の妖怪の名前を、日本人の名前（田中さん など）に替えてください](2026-12-27_appからcontent_練習の例文を日本人の名前にする.md) | 作業中 | 2026-12-27 |
| 2026-12-31 | app | [返事を作る会話を、市場町の残りから全部の Town に広げてほしい](2026-12-31_appからcontent_返事を作る会話を市場町の残りから広げる.md) | 作業中 | 2027-01-01 |

## 済み・取り下げ

| 出した日 | 出す側 | 中身 | 状態 | 受けた日 | 済んだ日 | PR |
|---|---|---|---|---|---|---|
| 2026-12-29 | review | [市場町の下書きに残る英訳4文と、そのうち教材にも入った2文を見直してほしい](2026-12-29_reviewからcontent_市場町に残る四つの英訳.md) | 済み | 2026-12-29 | 2026-12-29 | [#1424](https://github.com/s1300105/nihongo-school/pull/1424) |
| 2026-12-29 | app | [〜杯を n5-2-6 で教え、飲み物を「つ」で数える文をなくしてほしい（急ぎ）](2026-12-29_appからcontent_飲み物を杯で数える.md) | 済み | 2026-12-29 | 2026-12-29 | [#1402](https://github.com/s1300105/nihongo-school/pull/1402) |
| 2026-12-29 | app | [返事を作る会話 13 本（n5-2-6）の日本語を点検してほしい](2026-12-29_appからcontent_返事を作る会話13本の点検.md) | 済み | 2026-12-30 | 2026-12-30 | — |
| 2026-12-29 | app | [「一つ百円」と「三つで三百円」の違いを、文法の説明に足してほしい](2026-12-29_appからcontent_一つ百円と三つで三百円の説明.md) | 済み | 2026-12-29 | 2026-12-29 | [#1402](https://github.com/s1300105/nihongo-school/pull/1402) |
| 2026-12-29 | app | [「お茶」の英訳を『みんなの日本語』に合わせて tea, green tea にし、単語カードに説明を足してほしい](2026-12-29_appからcontent_お茶の英訳をteaにする.md) | 済み | 2026-12-29 | 2026-12-29 | [#1424](https://github.com/s1300105/nihongo-school/pull/1424) |
| 2026-12-29 | app | [n5-2-5・n5-2-8・n5-2-9 の足りない例文の案を、下書きに足してほしい](2026-12-29_appからcontent_n5-2-5と2-8と2-9の足りない例文.md) | 済み | 2026-12-30 | 2026-12-30 | [#1432](https://github.com/s1300105/nihongo-school/pull/1432) |
| 2026-12-28 | app | [市場町の、例文以外の文（宿題・単語カード・翻訳・作文・会話）の自然さを確かめてほしい](2026-12-28_appからcontent_市場町の例文以外の文の自然さ.md) | 済み | 2026-12-28 | 2026-12-28 | [#1350](https://github.com/s1300105/nihongo-school/pull/1350)、[#1352](https://github.com/s1300105/nihongo-school/pull/1352) |
| 2026-12-28 | app | [n5-2-4・2-5・2-6・2-8・2-9 の下書きに足した 572 文を、別の目で点検してほしい](2026-12-28_appからcontent_n5-2-4から2-9の足した例文の点検.md) | 済み | 2026-12-29 | 2026-12-29 | — |
| 2026-12-28 | app | [n5-2-1〜2-3 の例文を点検済みの文に入れ替え、「三つ三百円です」の形をなくしてほしい](2026-12-28_appからcontent_n5-2-1から2-3の例文の入れ替えと個数と値段の言い方.md) | 済み | 2026-12-28 | 2026-12-28 | [#1379](https://github.com/s1300105/nihongo-school/pull/1379) |
| 2026-12-27 | review | [時間の「前に」が先に出る2文の修正と、札の区切りの確認をお願いします](2026-12-27_reviewからcontent_時間の前にの先取りと札の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1295](https://github.com/s1300105/nihongo-school/pull/1295) |
| 2026-12-27 | review | [n4-7-9 の電話で「いつ退院しますか」を別解に加えてください](2026-12-27_reviewからcontent_御主人の退院を尋ねる電話の別解.md) | 済み | 2026-12-27 | 2026-12-27 | [#1273](https://github.com/s1300105/nihongo-school/pull/1273) |
| 2026-12-27 | review | [会話で不正解になった言い換え19件を見直してください](2026-12-27_reviewからcontent_会話の言い換え19件の見直し.md) | 済み | 2026-12-27 | 2026-12-27 | [#1160](https://github.com/s1300105/nihongo-school/pull/1160) |
| 2026-12-27 | app | [文法の説明の「next lesson」を、Lesson の分け方に左右されない言い方にしてください](2026-12-27_appからcontent_説明の中のnext_lessonの言い回し.md) | 済み | 2026-12-27 | 2026-12-27 | [#1227](https://github.com/s1300105/nihongo-school/pull/1227) |
| 2026-12-27 | app | [`docs/教材の構成.md` の、録音の直し方の説明を今の動きに合わせてください](2026-12-27_appからcontent_教材の構成の録音の直し方の説明.md) | 済み | 2026-12-27 | 2026-12-27 | [#1199](https://github.com/s1300105/nihongo-school/pull/1199) |
| 2026-12-27 | app | [教材の文書と道具の、単位の呼び名を英語（Chapter など）にそろえてください](2026-12-27_appからcontent_教材の単位の呼び名を英語にそろえる.md) | 済み | 2026-12-27 | 2026-12-27 | [#1199](https://github.com/s1300105/nihongo-school/pull/1199) |
| 2026-12-27 | app | [市場町のほかの 8 つの Chapter の例文を、新しい決まりで作ってほしい](2026-12-27_appからcontent_市場町の残り8Chapterの例文の下書き.md) | 済み | 2026-12-28 | 2026-12-28 | [#1338](https://github.com/s1300105/nihongo-school/pull/1338)、[#1339](https://github.com/s1300105/nihongo-school/pull/1339)、[#1340](https://github.com/s1300105/nihongo-school/pull/1340) |
| 2026-12-27 | app | [「人は場所です」の文を「〜にいます」に直してほしい](2026-12-27_appからcontent_人は場所ですの文を直す.md) | 済み | 2026-12-27 | 2026-12-27 | [#1295](https://github.com/s1300105/nihongo-school/pull/1295) |
| 2026-12-27 | app | [#1122・#1199 を main に合わせ、Town 3 の例文を新しいルールで選び直してほしい](2026-12-27_appからcontent_ぶつかった2件と町3の例文.md) | 済み | 2026-12-28 | 2026-12-28 | [#1315](https://github.com/s1300105/nihongo-school/pull/1315) |
| 2026-12-27 | app | [n5-2-1 の「これ」の説明の "They take は" を、語の数に左右されない文にしてください](2026-12-27_appからcontent_これの説明のTheyを直す.md) | 済み | 2026-12-27 | 2026-12-27 | [#1273](https://github.com/s1300105/nihongo-school/pull/1273) |
| 2026-12-27 | app | [n5-3-3 の電話で、「かっぱさんも来ます」を誤答に足してください](2026-12-27_appからcontent_n5-3-3の電話に来ますの誤答を足す.md) | 済み | 2026-12-27 | 2026-12-27 | [#1273](https://github.com/s1300105/nihongo-school/pull/1273) |
| 2026-12-27 | app | [n5-2-7 の例文を、最終点検を通った 60 文に入れ替えてほしい](2026-12-27_appからcontent_n5-2-7の例文を60文に入れ替える.md) | 済み | 2026-12-28 | 2026-12-28 | [#1336](https://github.com/s1300105/nihongo-school/pull/1336) |
| 2026-12-27 | app | [#1273 に main を取り込んで、CI を通してほしい](2026-12-27_appからcontent_1273にmainを取り込む.md) | 済み | 2026-12-27 | 2026-12-27 | [#1273](https://github.com/s1300105/nihongo-school/pull/1273) |
| 2026-12-26 | review | [電話と道の会話の別解を点検してください](2026-12-26_reviewからcontent_電話と道の会話の別解40場面.md) | 済み | 2026-12-26 | 2026-12-26 | [#1047](https://github.com/s1300105/nihongo-school/pull/1047) |
| 2026-12-26 | review | [雨の「降りました」と「何の毛」の読みを指定してください](2026-12-26_reviewからcontent_雨の降りましたと何の毛の読み.md) | 済み | 2026-12-26 | 2026-12-26 | [#1047](https://github.com/s1300105/nihongo-school/pull/1047) |
| 2026-12-26 | review | [復習の「ありがとう」と「間に」を見直してください](2026-12-26_reviewからcontent_復習の引用と間に.md) | 済み | 2026-12-26 | 2026-12-26 | [#1047](https://github.com/s1300105/nihongo-school/pull/1047) |
| 2026-12-26 | app | [疑問文の終わりの「。」と「？」の決まりを書き、最初の説明に足してほしい](2026-12-26_appからcontent_疑問文の終わりの記号の決まり.md) | 済み | 2026-12-26 | 2026-12-26 | [#1093](https://github.com/s1300105/nihongo-school/pull/1093) |
| 2026-12-26 | app | [依頼：早押しの記述を消すことと、間違いを直すページがない語の問題を足すこと](2026-12-26_appからcontent_早押しの記述と書いて直すページのない語.md) | 済み | 2026-12-26 | 2026-12-26 | [#1050](https://github.com/s1300105/nihongo-school/pull/1050) |
| 2026-12-26 | app | [単語カードの、言いかけで終わる説明 27 件を最後まで書いてほしい](2026-12-26_appからcontent_単語カードの言いかけの説明を最後まで書く.md) | 済み | 2026-12-26 | 2026-12-26 | [#1093](https://github.com/s1300105/nihongo-school/pull/1093) |
| 2026-12-26 | app | [単語カードの、言いかけで終わる説明の残り 22 件にも答えを書いてほしい](2026-12-26_appからcontent_単語カードの言いかけの説明の残り22件.md) | 済み | 2026-12-27 | 2026-12-27 | [#1093](https://github.com/s1300105/nihongo-school/pull/1093) |
| 2026-12-26 | app | [使われなくなった「十分」の録音の直しを消してほしい](2026-12-26_appからcontent_使われない十分の録音の直しを消す.md) | 済み | 2026-12-26 | 2026-12-26 | [#1047](https://github.com/s1300105/nihongo-school/pull/1047) |
| 2026-12-26 | app | [「から始まる」の説明と、不自然な例文 2 つを直してほしい](2026-12-26_appからcontent_から始まるの説明と不自然な例文2つ.md) | 済み | 2026-12-27 | 2026-12-27 | [#1122](https://github.com/s1300105/nihongo-school/pull/1122) |
| 2026-12-25 | review | [会話だけで場面と話のつながりが分かるようにしてほしい](2026-12-25_reviewからcontent_魚の競争と灯台と日記の会話.md) | 済み | 2026-12-25 | 2026-12-25 | [[#950](https://github.com/s1300105/nihongo-school/pull/950)](https://github.com/s1300105/nihongo-school[#950](https://github.com/s1300105/nihongo-school/pull/950)) |
| 2026-12-25 | review | [宿場町の財布の持ち主の呼び名と、猫又の口調の決まりをそろえてほしい](2026-12-25_reviewからcontent_宿場町の客と猫又の口調.md) | 済み | 2026-12-25 | 2026-12-25 | [#914](https://github.com/s1300105/nihongo-school/pull/914) |
| 2026-12-25 | review | [河童の作文を題と本文から直せるようにし、訂正の理由を見直してほしい](2026-12-25_reviewからcontent_作文の手掛かりと訂正の理由.md) | 済み | 2026-12-25 | 2026-12-25 | [#914](https://github.com/s1300105/nihongo-school/pull/914) |
| 2026-12-25 | review | [人魚の町の結末と、歌の誘いへの返事を見直してほしい](2026-12-25_reviewからcontent_人魚の町の結末と歌の誘いへの返事.md) | 済み | 2026-12-25 | 2026-12-25 | [#914](https://github.com/s1300105/nihongo-school/pull/914) |
| 2026-12-25 | app | [札を並べる問題の、足りない別解の候補を読んで足してほしい](2026-12-25_appからcontent_札を並べる問題の別解の候補.md) | 済み | 2026-12-25 | 2026-12-25 | [#980](https://github.com/s1300105/nihongo-school/pull/980) |
| 2026-12-24 | review | [例文・電話・道での出会い・作文の英訳を見直してほしい](2026-12-24_reviewからcontent_例文と電話と作文の英語を見直す.md) | 済み | 2026-12-24 | 2026-12-24 | [#860](https://github.com/s1300105/nihongo-school/pull/860) |
| 2026-12-24 | review | [N4町5〜8の河童の設定と、例文や会話の英訳を見直してほしい](2026-12-24_reviewからcontent_N4町5から8の例文と英訳.md) | 済み | 2026-12-24 | 2026-12-24 | [#726](https://github.com/s1300105/nihongo-school/pull/726) |
| 2026-12-24 | app | [英訳を日本語にできるだけ近づけ、不自然になるときだけ自然な英語にしてほしい](2026-12-24_appからcontent_英訳を日本語にできるだけ近づける.md) | 済み | 2026-12-24 | 2026-12-24 | [#776](https://github.com/s1300105/nihongo-school/pull/776)、[#779](https://github.com/s1300105/nihongo-school/pull/779)、[#782](https://github.com/s1300105/nihongo-school/pull/782)、[#817](https://github.com/s1300105/nihongo-school/pull/817)、[#827](https://github.com/s1300105/nihongo-school/pull/827) |
| 2026-12-24 | app | [問題に出る英文を、ひと目で意味がわかる自然な言い方にしてほしい](2026-12-24_appからcontent_問題の英文を分かりやすい言い方にする.md) | 済み | 2026-12-24 | 2026-12-24 | [#776](https://github.com/s1300105/nihongo-school/pull/776) |
| 2026-12-23 | review | [英語から日本語の札を並べる問題の別解を40文確認してほしい](2026-12-23_reviewからcontent_英語から札で作れる別解40文.md) | 済み | 2026-12-23 | 2026-12-23 | [#582](https://github.com/s1300105/nihongo-school/pull/582) |
| 2026-12-23 | review | [「ください／おねがいします」の別解を品物の注文に限ってほしい](2026-12-23_reviewからcontent_注文の別解を使う範囲.md) | 済み | 2026-12-23 | 2026-12-23 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-23 | review | [N5 の聞き取りで「友達は人です」が候補になる分類を見直してほしい](2026-12-23_reviewからcontent_N5の人などの誤答の分類.md) | 済み | 2026-12-23 | 2026-12-23 | [#626](https://github.com/s1300105/nihongo-school/pull/626) |
| 2026-12-23 | review | [N4 町1〜4で、意味を取り違えやすい英訳と会話の英語を直してほしい](2026-12-23_reviewからcontent_N4町1から4の英訳と会話の見直し.md) | 済み | 2026-12-23 | 2026-12-23 | [#710](https://github.com/s1300105/nihongo-school/pull/710) |
| 2026-12-23 | review | [夏の関所で社長と部長・課長を区別できるように英訳を直してほしい](2026-12-23_reviewからcontent_N4で社長を選ぶ問題の英訳.md) | 済み | 2026-12-23 | 2026-12-23 | [#693](https://github.com/s1300105/nihongo-school/pull/693) |
| 2026-12-23 | app | [N5・N4 の英訳のずれ 26 文を直し、4 語の訳とつづりをそろえてほしい](2026-12-23_appからcontent_英訳のずれと訳語をそろえる.md) | 済み | 2026-12-23 | 2026-12-23 | [#656](https://github.com/s1300105/nihongo-school/pull/656) |
| 2026-12-23 | app | [出番が早すぎる 11 語を後の町へ移し、教えたあと出てこない語を後の例文に入れてほしい](2026-12-23_appからcontent_早すぎる語の移動と出てこない語の使い直し.md) | 済み | 2026-12-23 | 2026-12-23 | [#654](https://github.com/s1300105/nihongo-school/pull/654)、[#657](https://github.com/s1300105/nihongo-school/pull/657) |
| 2026-12-23 | app | [N5 の分類の名前「buildings」を、中身に合う名前に絞ってほしい](2026-12-23_appからcontent_分類の名前buildingsを絞る.md) | 済み | 2026-12-23 | 2026-12-23 | [#651](https://github.com/s1300105/nihongo-school/pull/651) |
| 2026-12-23 | app | [PR 670・673 の点検で見つかった点を直してほしい](2026-12-23_appからcontent_PR670と673の点検の指摘を直す.md) | 済み | 2026-12-23 | 2026-12-23 | [#670](https://github.com/s1300105/nihongo-school/pull/670)・[#673](https://github.com/s1300105/nihongo-school/pull/673) |
| 2026-12-22 | review | [最初の「は」の文法カードがローマ字になる時期の説明を直してほしい](2026-12-22_reviewからcontent_最初のはをローマ字で読む説明.md) | 済み | 2026-12-22 | 2026-12-22 | [#450](https://github.com/s1300105/nihongo-school/pull/450) |
| 2026-12-22 | review | [市場町の既存の注文22文に「おねがいします」の別解を足してほしい](2026-12-22_reviewからcontent_市場町の既存の注文22文の別解.md) | 済み | 2026-12-22 | 2026-12-22 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-22 | review | [N5「入口」の読みを出題とふりがなでそろえてほしい](2026-12-22_reviewからcontent_N5入口の読みをそろえてほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-22 | review | [N5 の「町」を「まち」と読む指定を25文に追加してほしい](2026-12-22_reviewからcontent_N5の町の追加25文.md) | 済み | 2026-12-22 | 2026-12-22 | [#450](https://github.com/s1300105/nihongo-school/pull/450) |
| 2026-12-22 | review | [「届ける」の語彙表の意味を、教材で教える to deliver にそろえてほしい](2026-12-22_reviewからcontent_N4語彙表の届けるの意味.md) | 済み | 2026-12-22 | 2026-12-22 | [#488](https://github.com/s1300105/nihongo-school/pull/488) |
| 2026-12-22 | review | [N4 港町で「船の人」の最初の「ふ」が聞き取れない](2026-12-22_reviewからcontent_N4港町の船の最初の音.md) | 済み | 2026-12-22 | 2026-12-22 | [#450](https://github.com/s1300105/nihongo-school/pull/450) |
| 2026-12-22 | review | [N4 の電話と出会いで「今行きます」など6本の読みを指定してほしい](2026-12-22_reviewからcontent_N4の電話と出会いの6本の読み.md) | 済み | 2026-12-22 | 2026-12-22 | [#450](https://github.com/s1300105/nihongo-school/pull/450) |
| 2026-12-22 | review | [N4 の「町」と「米」を、教材の読みで録音できるようにしてほしい](2026-12-22_reviewからcontent_N4の町と米の読みの指定.md) | 済み | 2026-12-22 | 2026-12-22 | [#410](https://github.com/s1300105/nihongo-school/pull/410) |
| 2026-12-22 | review | [N4のゲストにひとこと返すShort 8本の台本を点検してほしい](2026-12-22_reviewからcontent_N4の町でひとことの台本の点検.md) | 済み | 2026-12-22 | 2026-12-22 | なし（[[#377](https://github.com/s1300105/nihongo-school/pull/377) のコメント](https://github.com/s1300105/nihongo-school[#377](https://github.com/s1300105/nihongo-school/pull/377)#issuecomment-7918116258)） |
| 2026-12-22 | review | [N4の「国際の会議」「港を建てる」の例文を自然な言い方にしてほしい](2026-12-22_reviewからcontent_N4の国際の会議と港を建てる.md) | 済み | 2026-12-22 | 2026-12-22 | [#488](https://github.com/s1300105/nihongo-school/pull/488) |
| 2026-12-22 | app | [漢字の読みの問題に使う「同じ漢字の別の読み」の一覧を作ってほしい](2026-12-22_appからcontent_漢字の読みの罠の一覧.md) | 済み | 2026-12-22 | 2026-12-22 | [#416](https://github.com/s1300105/nihongo-school/pull/416)・[#419](https://github.com/s1300105/nihongo-school/pull/419) |
| 2026-12-22 | app | [漢字の読みの罠：点検の指摘のうち「一人」「二人」は残してほしい](2026-12-22_appからcontent_漢字の読みの一人と二人の扱い.md) | 取り下げ | — | 2026-12-22 | — |
| 2026-12-22 | app | [「昨夜の新聞はどこですか。」の読みの指定を足してほしい](2026-12-22_appからcontent_昨夜の新聞の読みの指定.md) | 済み | 2026-12-22 | 2026-12-22 | [#488](https://github.com/s1300105/nihongo-school/pull/488) |
| 2026-12-22 | app | [教材に新しい漢字の語を足したら、ふりがなの一覧を作り直してほしい](2026-12-22_appからcontent_教材を足したあとのふりがなの一覧の作り直し.md) | 済み | 2026-12-22 | 2026-12-22 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-22 | app | [市場町（N5 町2）の例文を増やし、1 つの場所を 10 回のレッスンで練習できるようにしてほしい](2026-12-22_appからcontent_市場町の例文を増やす.md) | 済み | 2026-12-22 | 2026-12-22 | [#523](https://github.com/s1300105/nihongo-school/pull/523)・[#525](https://github.com/s1300105/nihongo-school/pull/525)・[#528](https://github.com/s1300105/nihongo-school/pull/528) |
| 2026-12-22 | app | [PR #553 と main のぶつかりを解いてほしい](2026-12-22_appからcontent_PR553のぶつかりを解いてほしい.md) | 済み | 2026-12-23 | 2026-12-23 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-22 | app | [#410（N4 の「町」「米」の読みの指定）を main に合わせてほしい](2026-12-22_appからcontent_PR410をmainに合わせる.md) | 済み | 2026-12-22 | 2026-12-22 | [#410](https://github.com/s1300105/nihongo-school/pull/410) |
| 2026-12-21 | review | [N4 再点検で残った別解・作文の手がかり・文法の説明](2026-12-21_reviewからcontent_N4再点検で残った別解と説明.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268)、[#278](https://github.com/s1300105/nihongo-school/pull/278) |
| 2026-12-21 | review | [N4 全8町で正答が崩れる7問、正解の重なり、学習順と日英の修正](2026-12-21_reviewからcontent_N4全8町の正答と学習順の修正.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268) |
| 2026-12-21 | review | [N4 の誤答候補に出る未習の文法と、8-3 の作文のつながり](2026-12-21_reviewからcontent_N4の誤答候補の学習順と作文のつながり.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268)、[#278](https://github.com/s1300105/nihongo-school/pull/278) |
| 2026-12-21 | app | [誤答候補（alt）の前後の文字を戻した 61 件の意味を確かめてほしい](2026-12-21_appからcontent_誤答候補の前後の文字を戻した61件の意味の確認.md) | 済み | 2026-12-21 | 2026-12-21 | [[#349](https://github.com/s1300105/nihongo-school/pull/349)](https://github.com/s1300105/nihongo-school[#349](https://github.com/s1300105/nihongo-school/pull/349)) |
| 2026-12-21 | app | [N4 の語の使い方のメモ・仲間分け・説明と、単語の絵の一覧を作ってほしい](2026-12-21_appからcontent_N4の語の説明と単語の絵の一覧.md) | 済み | 2026-12-21 | 2026-12-21 | [[#365](https://github.com/s1300105/nihongo-school/pull/365)](https://github.com/s1300105/nihongo-school[#365](https://github.com/s1300105/nihongo-school/pull/365))、[[#368](https://github.com/s1300105/nihongo-school/pull/368)](https://github.com/s1300105/nihongo-school[#368](https://github.com/s1300105/nihongo-school/pull/368)) |
| 2026-12-21 | app | [N4 の町と場所を本番に入れる SQL と、町6 の地図の名前](2026-12-21_appからcontent_N4の町と場所のSQLと町6の地図名.md) | 済み | 2026-12-21 | 2026-12-21 | [[#326](https://github.com/s1300105/nihongo-school/pull/326)](https://github.com/s1300105/nihongo-school[#326](https://github.com/s1300105/nihongo-school/pull/326)) |
| 2026-12-21 | app | [N4 の教材に残る、教える前に使っている形（13 文）を直してほしい](2026-12-21_appからcontent_N4の教材に残る未習の15件.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268) |
| 2026-12-21 | app | [N4 の太鼓の先生と旅館の客を、話し手 teacher・guest にしてほしい](2026-12-21_appからcontent_N4の太鼓の先生と旅館の客の話し手.md) | 済み | 2026-12-21 | 2026-12-21 | [[#349](https://github.com/s1300105/nihongo-school/pull/349)](https://github.com/s1300105/nihongo-school[#349](https://github.com/s1300105/nihongo-school/pull/349)) |
| 2026-12-21 | app | [N4 の夏の関所の天狗の台詞と、N4 の町に着いたときのあいさつを書いてほしい](2026-12-21_appからcontent_N4の夏の関所と町に着いたときの台詞.md) | 済み | 2026-12-21 | 2026-12-21 | [[#370](https://github.com/s1300105/nihongo-school/pull/370)](https://github.com/s1300105/nihongo-school[#370](https://github.com/s1300105/nihongo-school/pull/370)) |
| 2026-12-19 | review | [N5全8町の会話・学習順・日英の添削と練習文の追加案](2026-12-19_reviewからcontent_N5全町再点検.md) | 済み | 2026-12-19 | 2026-12-19 | [#257](https://github.com/s1300105/nihongo-school/pull/257) |
| 2026-12-19 | review | [N5の発音説明と英文の訂正、録音の読み指定](2026-12-19_reviewからcontent_N5の英文と本番音声.md) | 済み | 2026-12-19 | 2026-12-19 | [#239](https://github.com/s1300105/nihongo-school/pull/239) |
| 2026-12-19 | review | [N5の8町からの電話に答えるShortの台本点検](2026-12-19_reviewからcontent_N5の町から電話の台本点検.md) | 済み | 2026-12-19 | 2026-12-19 | — |
| 2026-12-19 | review | [N5の語順と日英の添削](2026-12-19_reviewからcontent_N5の初回表示と添削.md) | 済み | 2026-12-19 | 2026-12-19 | [#232](https://github.com/s1300105/nihongo-school/pull/232) |
| 2026-12-18 | review | [町4〜8の教材点検で見つけた採点と表現のずれ](2026-12-18_reviewからcontent_町4〜8の教材点検.md) | 済み | 2026-12-18 | 2026-12-18 | [#129](https://github.com/s1300105/nihongo-school/pull/129) |
| 2026-12-18 | review | [Short v3「ありがとう」「すみません」の台本点検](2026-12-18_reviewからcontent_Short_v3台本点検.md) | 済み | 2026-12-18 | 2026-12-18 | — |
| 2026-12-18 | assets | [絵で意味が伝わる語の一覧と構図を素材担当に渡す（content-2）](2026-12-18_assetsからcontent_絵で伝わる語の構図.md) | 済み | 2026-12-18 | 2026-12-18 | — |

<!-- requests:end -->
