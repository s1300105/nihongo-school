# 依頼の一覧

チャット・AI の間の依頼は、**受ける側の担当のフォルダ**に 1 件 1 ファイルで置きます。各担当は、作業を始める前に自分のフォルダだけを見れば、自分あての依頼がわかります。

> **全員が守る決まりは [AGENTS.md](../../AGENTS.md) の 3 節「依頼の決まり」です。** 詳しい書き方は [やり取りの決まり.md](../やり取りの決まり.md) の 4〜5 節にあります。

| フォルダ | 受ける側 | 頼むこと |
|---|---|---|
| [app/](app/README.md) | nihongo-app（Claude Code） | アプリ・データベース・文書の変更、`main` への取り込み、本番への反映、録音、世界観の判断 |
| [content/](content/README.md) | nihongo-content（Claude Code） | 教材を書く・直す、教えた語の点検 |
| [assets/](assets/README.md) | nihongo-assets（Codex） | 町の地図、キャラクターの動画、町の移動の動画などの 3D の素材 |
| [review/](review/README.md) | nihongo-review（Codex） | PR や教材の点検、マーケティング用の Short |

- 依頼のファイルを足すのは、**どの担当がしてもよい**（持ち場の外でも、このフォルダだけは例外）。
- 依頼の状態を変える（受けた・作業中・済み）のは、受ける側がします。
- どの担当がどの担当に、いつ出し、いつ受けられ、いつ済んだかは、依頼の頭の記録欄に書きます。下の表は、そこから `python3 -I tools/requests/requests.py` が作ります。**表は手で直しません**（CI が食い違いを止めます）。
- 「出した」のまま 3 日を過ぎた依頼は、CI が警告を出します。

# 全体の一覧

<!-- requests:begin（tools/requests/requests.py が作る。手で直さない） -->

## 出ている依頼

| 出した日 | 出す側 → 受ける側 | 中身 | 状態 | 受けた日 |
|---|---|---|---|---|
| 2026-12-25 | app → content | [新しい語を主役にした例文を、N5 の町3 から増やしてほしい](content/2026-12-25_appからcontent_新しい語を主役にした例文を町3から増やす.md) | 受けた | 2026-12-26 |
| 2026-12-26 | app → assets | [単語の絵「デパート」が学校に見えるのを直してほしい](assets/2026-12-26_appからassets_デパートの絵が学校に見える.md) | 受けた | 2026-12-27 |
| 2026-12-26 | app → assets | [町の地図の上の河童とゲストに、その場の動きを足してほしい](assets/2026-12-26_appからassets_地図の上の河童とゲストの動き.md) | 受けた | 2026-12-26 |
| 2026-12-26 | app → content | [「から始まる」の説明と、不自然な例文 2 つを直してほしい](content/2026-12-26_appからcontent_から始まるの説明と不自然な例文2つ.md) | 受けた | 2026-12-27 |
| 2026-12-26 | app → review | [宣伝の動画の名前を「Kappily」に変えてほしい](review/2026-12-26_appからreview_動画の名前をKappilyに.md) | 受けた | 2026-12-27 |
| 2026-12-26 | content → app | [町3 の例文と練習の回の取り込みと、用件が抜けても通る採点の直し](app/2026-12-26_contentからapp_町3の取り込みと用件が抜けても通る採点.md) | 作業中 | 2026-12-26 |
| 2026-12-27 | app → assets | [単語の絵「会社」が家に見えるのを直してほしい](assets/2026-12-27_appからassets_会社の絵が家に見える.md) | 受けた | 2026-12-27 |
| 2026-12-27 | app → content | [n5-3-3 の電話で、「かっぱさんも来ます」を誤答に足してください](content/2026-12-27_appからcontent_n5-3-3の電話に来ますの誤答を足す.md) | 受けた | 2026-12-27 |
| 2026-12-27 | app → content | [n5-2-1 の「これ」の説明の "They take は" を、語の数に左右されない文にしてください](content/2026-12-27_appからcontent_これの説明のTheyを直す.md) | 受けた | 2026-12-27 |
| 2026-12-27 | app → content | [「人は場所です」の文を「〜にいます」に直してほしい](content/2026-12-27_appからcontent_人は場所ですの文を直す.md) | 受けた | 2026-12-27 |
| 2026-12-27 | app → content | [教材の文書と道具の、単位の呼び名を英語（Chapter など）にそろえてください](content/2026-12-27_appからcontent_教材の単位の呼び名を英語にそろえる.md) | 受けた | 2026-12-27 |
| 2026-12-27 | app → content | [`docs/教材の構成.md` の、録音の直し方の説明を今の動きに合わせてください](content/2026-12-27_appからcontent_教材の構成の録音の直し方の説明.md) | 受けた | 2026-12-27 |
| 2026-12-27 | app → content | [練習の例文の妖怪の名前を、日本人の名前（田中さん など）に替えてください](content/2026-12-27_appからcontent_練習の例文を日本人の名前にする.md) | 受けた | 2026-12-27 |
| 2026-12-27 | app → content | [文法の説明の「next lesson」を、Lesson の分け方に左右されない言い方にしてください](content/2026-12-27_appからcontent_説明の中のnext_lessonの言い回し.md) | 受けた | 2026-12-27 |
| 2026-12-27 | app → review | [読みの指定を直して作り直した録音 56 本を聞いてほしい](review/2026-12-27_appからreview_読みの指定を直した56本の試聴.md) | 受けた | 2026-12-27 |
| 2026-12-27 | assets → app | [地面の軽量化の前提になる2件を順に点検してほしい](app/2026-12-27_assetsからapp_地面の軽量化に先立つ2件の点検.md) | 受けた | 2026-12-27 |
| 2026-12-27 | content → app | [「これ」の説明を確かめるテストを、新しい文に合わせてください（#1273 の CI が止まっています）](app/2026-12-27_contentからapp_これの説明の確かめを新しい文に.md) | 受けた | 2026-12-27 |
| 2026-12-27 | review → app | [拡大した横画面で「Answer」と自分の番が隠れる所を直してください](app/2026-12-27_reviewからapp_拡大時に電話の応答と自分の番が隠れる.md) | 出した | — |
| 2026-12-27 | review → app | [単語の途中で切れる札と「ねだん」の判定を直してください](app/2026-12-27_reviewからapp_札が単語の途中で切れる例.md) | 出した | — |
| 2026-12-27 | review → content | [n4-7-9 の電話で「いつ退院しますか」を別解に加えてください](content/2026-12-27_reviewからcontent_御主人の退院を尋ねる電話の別解.md) | 受けた | 2026-12-27 |
| 2026-12-27 | review → content | [時間の「前に」が先に出る2文の修正と、札の区切りの確認をお願いします](content/2026-12-27_reviewからcontent_時間の前にの先取りと札の点検.md) | 出した | — |

## 済み・取り下げ

| 出した日 | 出す側 → 受ける側 | 中身 | 状態 | 受けた日 | 済んだ日 | PR |
|---|---|---|---|---|---|---|
| 2026-12-27 | review → content | [会話で不正解になった言い換え19件を見直してください](content/2026-12-27_reviewからcontent_会話の言い換え19件の見直し.md) | 済み | 2026-12-27 | 2026-12-27 | [#1160](https://github.com/s1300105/nihongo-school/pull/1160) |
| 2026-12-27 | review → app | [録音の保存先などを書き忘れたときは、処理を始める前に止めてください](app/2026-12-27_reviewからapp_録音の保存先を書き忘れたときの停止.md) | 済み | 2026-12-27 | 2026-12-27 | [#1166](https://github.com/s1300105/nihongo-school/pull/1166) |
| 2026-12-27 | review → app | [n4-7-9 の電話で、誰がいつ退院するかを取り違えないようにしてください](app/2026-12-27_reviewからapp_退院の時期と相手を区別する採点.md) | 済み | 2026-12-27 | 2026-12-27 | [#1234](https://github.com/s1300105/nihongo-school/pull/1234) |
| 2026-12-27 | review → app | [nihongo-review の点検に本番 Web での操作確認を加えてください](app/2026-12-27_reviewからapp_本番Webの操作確認を点検に加える.md) | 済み | 2026-12-27 | 2026-12-27 | [#1255](https://github.com/s1300105/nihongo-school/pull/1255) |
| 2026-12-27 | review → app | [たぬきの「十時半」の聞き直しをお願いします](app/2026-12-27_reviewからapp_十時半の聞き直し.md) | 済み | 2026-12-27 | 2026-12-27 | [#1255](https://github.com/s1300105/nihongo-school/pull/1255) |
| 2026-12-27 | review → app | [会話でかなの表記や別解によって通る取り違えを見てください](app/2026-12-27_reviewからapp_会話のかなと別解で残る取り違え5例.md) | 済み | 2026-12-27 | 2026-12-27 | [#1166](https://github.com/s1300105/nihongo-school/pull/1166) |
| 2026-12-27 | review → app | [会話で時・人物・色などを変えても正解になる8件を見てください](app/2026-12-27_reviewからapp_会話で指定と違う答えが通る8件.md) | 済み | 2026-12-27 | 2026-12-27 | [#1166](https://github.com/s1300105/nihongo-school/pull/1166) |
| 2026-12-27 | review → app | [review-97 の次に進める仕事を足してください](app/2026-12-27_reviewからapp_review97の次の計画.md) | 済み | 2026-12-27 | 2026-12-27 | [#1255](https://github.com/s1300105/nihongo-school/pull/1255) |
| 2026-12-27 | review → app | [review-94 の次に進める仕事を足してください](app/2026-12-27_reviewからapp_review94の次の計画.md) | 済み | 2026-12-27 | 2026-12-27 | — |
| 2026-12-27 | review → app | [review-92 の次に進める仕事を足してください](app/2026-12-27_reviewからapp_review92の次の計画.md) | 済み | 2026-12-27 | 2026-12-27 | [#1174](https://github.com/s1300105/nihongo-school/pull/1174) |
| 2026-12-27 | review → app | [n5-3 の「町」と「何時」の録音を文と札でそろえてください](app/2026-12-27_reviewからapp_n5-3の町と何時の録音.md) | 済み | 2026-12-27 | 2026-12-27 | [#1166](https://github.com/s1300105/nihongo-school/pull/1166) |
| 2026-12-27 | content → review | [茶畑の里（Town 4）に足した例文（#1204・#1212・#1218）の点検](review/2026-12-27_contentからreview_茶畑の里の例文の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1204](https://github.com/s1300105/nihongo-school/pull/1204)・[#1212](https://github.com/s1300105/nihongo-school/pull/1212)・[#1218](https://github.com/s1300105/nihongo-school/pull/1218) |
| 2026-12-27 | content → review | [単語カードの説明の残り 22 件（#1093 に追加）の点検](review/2026-12-27_contentからreview_単語カードの説明の残り22件の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1093](https://github.com/s1300105/nihongo-school/pull/1093) |
| 2026-12-27 | content → review | [例文に出る町の人の決まりと、n5-2 の例文（#1278）の点検](review/2026-12-27_contentからreview_例文に出る町の人とn5-2の例文の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1278](https://github.com/s1300105/nihongo-school/pull/1278) |
| 2026-12-27 | content → review | [会話の言い換えを足した直し（#1160）の点検](review/2026-12-27_contentからreview_会話の言い換えの別解の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1160](https://github.com/s1300105/nihongo-school/pull/1160) |
| 2026-12-27 | content → review | [「から始まる」の説明と、例文 2 つの直し（#1122）の点検](review/2026-12-27_contentからreview_から始まるの説明と例文2つの点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1122](https://github.com/s1300105/nihongo-school/pull/1122) |
| 2026-12-27 | content → app | [会話の別解を足した所で、意味の違う答えが通る 6 件も見てください](app/2026-12-27_contentからapp_別解を足した会話で意味の違う答えが通る6件.md) | 済み | 2026-12-27 | 2026-12-27 | [#1166](https://github.com/s1300105/nihongo-school/pull/1166) |
| 2026-12-27 | assets → app | [電話の正解でゲスト8体もうなずくようにする](app/2026-12-27_assetsからapp_電話の正解でゲストもうなずく.md) | 済み | 2026-12-27 | 2026-12-27 | [#1171](https://github.com/s1300105/nihongo-school/pull/1171) |
| 2026-12-27 | assets → app | [電話の声が流れている間だけ13体の talk を繰り返す](app/2026-12-27_assetsからapp_電話の声に合わせて話す.md) | 済み | 2026-12-27 | 2026-12-27 | [#1171](https://github.com/s1300105/nihongo-school/pull/1171) |
| 2026-12-27 | assets → app | [地図の河童の joy・wave・look を使う](app/2026-12-27_assetsからapp_地図の河童が喜ぶ手を振る見回す.md) | 済み | 2026-12-27 | 2026-12-27 | [#1171](https://github.com/s1300105/nihongo-school/pull/1171) |
| 2026-12-27 | assets → app | [一人称の旅で、見えない区画や部品の描画を減らす](app/2026-12-27_assetsからapp_一人称の旅の描画負荷.md) | 済み | 2026-12-27 | 2026-12-27 | [#1155](https://github.com/s1300105/nihongo-school/pull/1155) |
| 2026-12-27 | assets → app | [レッスンの正解に拍手、間違いに「おしい」と励ましを加える](app/2026-12-27_assetsからapp_レッスンの拍手と励まし.md) | 済み | 2026-12-27 | 2026-12-27 | [#1171](https://github.com/s1300105/nihongo-school/pull/1171) |
| 2026-12-27 | assets → app | [レッスンの正解2本と、答えを待つ河童の動きを加える](app/2026-12-27_assetsからapp_ガッツポーズと皿のしずくと聞く動き.md) | 済み | 2026-12-27 | 2026-12-27 | [#1171](https://github.com/s1300105/nihongo-school/pull/1171) |
| 2026-12-27 | assets → app | [選定済みの笑顔の河童A案をアプリのアイコンに反映してほしい](app/2026-12-27_assetsからapp_アイコンの案を選んでもらう.md) | 済み | 2026-12-27 | 2026-12-27 | [#1171](https://github.com/s1300105/nihongo-school/pull/1171) |
| 2026-12-27 | assets → app | [N5の峠を旅するとき、雲の下端が横線になるのを直してほしい](app/2026-12-27_assetsからapp_N5の峠で雲の下端が横線になる.md) | 済み | 2026-12-27 | 2026-12-27 | [#1223](https://github.com/s1300105/nihongo-school/pull/1223) |
| 2026-12-27 | app → review | [市場町の出題のルール（#1197）の直しの再点検](review/2026-12-27_appからreview_市場町の出題ルールの直しの再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1197](https://github.com/s1300105/nihongo-school/pull/1197) |
| 2026-12-27 | app → review | [市場町の出題のルール（#1197）の点検](review/2026-12-27_appからreview_市場町の出題ルールの点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1197](https://github.com/s1300105/nihongo-school/pull/1197) |
| 2026-12-27 | app → review | [市場町の出題のルール（#1197）の 2 回目の直しの再点検](review/2026-12-27_appからreview_市場町の出題ルールの2回目の直しの再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1197](https://github.com/s1300105/nihongo-school/pull/1197) |
| 2026-12-27 | app → review | [市場町の Square 1 と 2 を同じ形にする変更（#1247）の点検](review/2026-12-27_appからreview_市場町のSquare1と2を同じ形にする点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1247](https://github.com/s1300105/nihongo-school/pull/1247) |
| 2026-12-27 | app → review | [n5-3-2「十時半じゃないです。今、十時四十分ですよ。」の録音の聞き直しをお願いします](review/2026-12-27_appからreview_十時半の録音の再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1255](https://github.com/s1300105/nihongo-school/pull/1255) |
| 2026-12-27 | app → review | [#1267（出た回数と出会いの少なさで文を選ぶ）の点検をお願いします](review/2026-12-27_appからreview_出題の選び方の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1267](https://github.com/s1300105/nihongo-school/pull/1267) |
| 2026-12-27 | app → review | [#1166 で作り直した録音のうち、高低が気になる 21 本の試聴](review/2026-12-27_appからreview_作り直した録音の気になる21本の試聴.md) | 済み | 2026-12-27 | 2026-12-27 | [#1166](https://github.com/s1300105/nihongo-school/pull/1166) |
| 2026-12-27 | app → review | [n5-2-7 の例文の下書き 70 文の自然さを点検してほしい](review/2026-12-27_appからreview_n5-2-7の例文の下書きの自然さの点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1280](https://github.com/s1300105/nihongo-school/pull/1280) |
| 2026-12-27 | app → review | [#1257（全部かなの読みの指定の直し）の点検をお願いします](review/2026-12-27_appからreview_1257の読みの指定の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1257](https://github.com/s1300105/nihongo-school/pull/1257) |
| 2026-12-27 | app → review | [#1234（話す答えの採点の直し）の点検をお願いします](review/2026-12-27_appからreview_1234の話す採点の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1234](https://github.com/s1300105/nihongo-school/pull/1234) |
| 2026-12-27 | app → review | [#1234（話す答えの採点の直し）の再点検をお願いします](review/2026-12-27_appからreview_1234の再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1234](https://github.com/s1300105/nihongo-school/pull/1234) |
| 2026-12-27 | app → review | [録音の道具の直しの点検](review/2026-12-27_appからreview_1207の録音の道具の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1207](https://github.com/s1300105/nihongo-school/pull/1207) |
| 2026-12-27 | app → review | [#1207（録音の道具の直し）の再点検をお願いします](review/2026-12-27_appからreview_1207の再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1207](https://github.com/s1300105/nihongo-school/pull/1207) |
| 2026-12-27 | app → review | [アカウントを選ぶ画面のログインのやり直しの点検](review/2026-12-27_appからreview_1187のアカウントを選ぶ画面の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1187](https://github.com/s1300105/nihongo-school/pull/1187) |
| 2026-12-27 | app → review | [使わなくなったデータベースの関数を消す直しの点検](review/2026-12-27_appからreview_1180の使わない関数を消す点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1180](https://github.com/s1300105/nihongo-school/pull/1180) |
| 2026-12-27 | app → review | [#1171 の直しの再点検](review/2026-12-27_appからreview_1171の直しの再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1171](https://github.com/s1300105/nihongo-school/pull/1171) |
| 2026-12-27 | app → review | [#1171（河童とゲストの新しい動き、アイコン）の点検](review/2026-12-27_appからreview_1171の新しい動きとアイコンの点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1171](https://github.com/s1300105/nihongo-school/pull/1171) |
| 2026-12-27 | app → review | [「町」「何時」の録音と、会話の採点の直しの点検](review/2026-12-27_appからreview_1166の録音と会話の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1166](https://github.com/s1300105/nihongo-school/pull/1166) |
| 2026-12-27 | app → review | [録音と会話の直し #1166 の再点検](review/2026-12-27_appからreview_1166の直しの再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1166](https://github.com/s1300105/nihongo-school/pull/1166) |
| 2026-12-27 | app → review | [レッスンの問題作りを速くする直しの点検](review/2026-12-27_appからreview_1135のレッスン作りの速さの点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1135](https://github.com/s1300105/nihongo-school/pull/1135) |
| 2026-12-27 | app → review | [#1084 の 2 回目の直しの再点検](review/2026-12-27_appからreview_1084の直しの再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1084](https://github.com/s1300105/nihongo-school/pull/1084) |
| 2026-12-27 | app → review | [#1084 の 4 回目の直しの再点検](review/2026-12-27_appからreview_1084の4回目の直しの再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1084](https://github.com/s1300105/nihongo-school/pull/1084) |
| 2026-12-27 | app → review | [#1084 の 3 回目の直しの再点検](review/2026-12-27_appからreview_1084の3回目の直しの再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1084](https://github.com/s1300105/nihongo-school/pull/1084) |
| 2026-12-27 | app → assets | [#1223 の「雲が一瞬で薄くなる」直しを実機で再点検してほしい](assets/2026-12-27_appからassets_1223の雲が一瞬で消える直しの再点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1223](https://github.com/s1300105/nihongo-school/pull/1223) |
| 2026-12-27 | app → assets | [#1223（峠の雲を地面で薄れさせる）を実機の GPU で確かめてほしい](assets/2026-12-27_appからassets_1223の峠の雲を実機で確かめる.md) | 済み | 2026-12-27 | 2026-12-27 | [#1223](https://github.com/s1300105/nihongo-school/pull/1223) |
| 2026-12-27 | app → assets | [#1098 に main を取り込み、計画の行を合わせてほしい](assets/2026-12-27_appからassets_1098の計画の行を合わせる.md) | 済み | 2026-12-27 | 2026-12-27 | [#1098](https://github.com/s1300105/nihongo-school/pull/1098) |
| 2026-12-26 | review → content | [電話と道の会話の別解を点検してください](content/2026-12-26_reviewからcontent_電話と道の会話の別解40場面.md) | 済み | 2026-12-26 | 2026-12-26 | [#1047](https://github.com/s1300105/nihongo-school/pull/1047) |
| 2026-12-26 | review → content | [雨の「降りました」と「何の毛」の読みを指定してください](content/2026-12-26_reviewからcontent_雨の降りましたと何の毛の読み.md) | 済み | 2026-12-26 | 2026-12-26 | [#1047](https://github.com/s1300105/nihongo-school/pull/1047) |
| 2026-12-26 | review → content | [復習の「ありがとう」と「間に」を見直してください](content/2026-12-26_reviewからcontent_復習の引用と間に.md) | 済み | 2026-12-26 | 2026-12-26 | [#1047](https://github.com/s1300105/nihongo-school/pull/1047) |
| 2026-12-26 | review → app | [札と読みが違う例文3本の本番録音を直してください](app/2026-12-26_reviewからapp_雨の降りましたと何の毛の再録.md) | 済み | 2026-12-26 | 2026-12-26 | — |
| 2026-12-26 | review → app | [正しい文に印を付けたときの説明を分かりやすくしてください](app/2026-12-26_reviewからapp_復習で正しい文に付けた印の説明.md) | 済み | 2026-12-26 | 2026-12-26 | [#1078](https://github.com/s1300105/nihongo-school/pull/1078) |
| 2026-12-26 | review → app | [ふりがなの読み分けを直してください（review-84）](app/2026-12-26_reviewからapp_催しを開くと人を表す方の読み分け.md) | 済み | 2026-12-26 | 2026-12-26 | [#1078](https://github.com/s1300105/nihongo-school/pull/1078) |
| 2026-12-26 | review → app | [電話や道の会話で反対の意味が通る例を点検してください](app/2026-12-26_reviewからapp_会話で反対の意味も通る採点.md) | 済み | 2026-12-26 | 2026-12-26 | [#1071](https://github.com/s1300105/nihongo-school/pull/1071) |
| 2026-12-26 | review → app | [review-87 の次に進める仕事を足してください](app/2026-12-26_reviewからapp_review87の次の計画.md) | 済み | 2026-12-26 | 2026-12-26 | [#1079](https://github.com/s1300105/nihongo-school/pull/1079) |
| 2026-12-26 | content → review | [電話の別解と「間に」の直し（#1047）の点検](review/2026-12-26_contentからreview_電話の別解と間にの点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1047](https://github.com/s1300105/nihongo-school/pull/1047) |
| 2026-12-26 | content → review | [間違いを直すページ 228 問（#1050）の点検](review/2026-12-26_contentからreview_間違いを直すページ228問の点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1050](https://github.com/s1300105/nihongo-school/pull/1050) |
| 2026-12-26 | content → review | [町3 の 3-4〜3-9 の例文と練習の回（#1058・#1059・#1060）の点検](review/2026-12-26_contentからreview_町3の残りの例文と練習の回の点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1058](https://github.com/s1300105/nihongo-school/pull/1058)・[#1059](https://github.com/s1300105/nihongo-school/pull/1059)・[#1060](https://github.com/s1300105/nihongo-school/pull/1060) |
| 2026-12-26 | content → review | [町3 の 3-1〜3-3 に足した例文（#1054）の点検](review/2026-12-26_contentからreview_町3の例文279文の点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1054](https://github.com/s1300105/nihongo-school/pull/1054) |
| 2026-12-26 | content → review | [単語カードの説明 27 件と、質問の終わりの記号の決まり（#1093）の点検](review/2026-12-26_contentからreview_単語カードの説明27件と質問の記号の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1093](https://github.com/s1300105/nihongo-school/pull/1093) |
| 2026-12-26 | content → app | [「失礼します」と聞き取られたときの採点と、#1047 の取り込み](app/2026-12-26_contentからapp_失礼しますの採点と1047の取り込み.md) | 済み | 2026-12-26 | 2026-12-26 | [#1071](https://github.com/s1300105/nihongo-school/pull/1071) |
| 2026-12-26 | content → app | [3-3 の「Speak and write」で、札を並べる問題が 5 問続くのを直してほしい](app/2026-12-26_contentからapp_3-3の練習の回で札並べが続く.md) | 済み | 2026-12-26 | 2026-12-26 | [#1081](https://github.com/s1300105/nihongo-school/pull/1081) |
| 2026-12-26 | app → review | [辞書の検索とローマ字の区切りの PR を点検してほしい（#1115）](review/2026-12-26_appからreview_辞書の検索とローマ字の区切りの点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1115](https://github.com/s1300105/nihongo-school/pull/1115) |
| 2026-12-26 | app → review | [続けて復習と、答えだけが長い問題（#1022）の点検](review/2026-12-26_appからreview_続けて復習と長い答えの点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1022](https://github.com/s1300105/nihongo-school/pull/1022) |
| 2026-12-26 | app → review | [紛らわしい選択肢を混ぜる直し（#1089）の点検](review/2026-12-26_appからreview_紛らわしい選択肢の点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1089](https://github.com/s1300105/nihongo-school/pull/1089) |
| 2026-12-26 | app → review | [点検の指摘の直し（#1084）の点検](review/2026-12-26_appからreview_点検の指摘の直しの点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1084](https://github.com/s1300105/nihongo-school/pull/1084) |
| 2026-12-26 | app → review | [河童の宿題の 12 問と 3 つの枠（#1041）の点検](review/2026-12-26_appからreview_河童の宿題の12問と3つの枠の点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1041](https://github.com/s1300105/nihongo-school/pull/1041) |
| 2026-12-26 | app → review | [市場町の型の直しを点検してください（#1039）](review/2026-12-26_appからreview_市場町の型の直しの点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1039](https://github.com/s1300105/nihongo-school/pull/1039) |
| 2026-12-26 | app → review | [入りきらない復習の採点（#1020）の点検](review/2026-12-26_appからreview_入りきらない復習の採点の点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1020](https://github.com/s1300105/nihongo-school/pull/1020) |
| 2026-12-26 | app → review | [電話と出会いの採点の直し（#1071）の点検](review/2026-12-26_appからreview_会話の採点の直しの点検.md) | 済み | 2026-12-27 | 2026-12-27 | [#1071](https://github.com/s1300105/nihongo-school/pull/1071) |
| 2026-12-26 | app → review | [XP などをなくす変更（#1063）の点検](review/2026-12-26_appからreview_XPをなくす変更の点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1063](https://github.com/s1300105/nihongo-school/pull/1063) |
| 2026-12-26 | app → content | [疑問文の終わりの「。」と「？」の決まりを書き、最初の説明に足してほしい](content/2026-12-26_appからcontent_疑問文の終わりの記号の決まり.md) | 済み | 2026-12-26 | 2026-12-26 | [#1093](https://github.com/s1300105/nihongo-school/pull/1093) |
| 2026-12-26 | app → content | [依頼：早押しの記述を消すことと、間違いを直すページがない語の問題を足すこと](content/2026-12-26_appからcontent_早押しの記述と書いて直すページのない語.md) | 済み | 2026-12-26 | 2026-12-26 | [#1050](https://github.com/s1300105/nihongo-school/pull/1050) |
| 2026-12-26 | app → content | [単語カードの、言いかけで終わる説明 27 件を最後まで書いてほしい](content/2026-12-26_appからcontent_単語カードの言いかけの説明を最後まで書く.md) | 済み | 2026-12-26 | 2026-12-26 | [#1093](https://github.com/s1300105/nihongo-school/pull/1093) |
| 2026-12-26 | app → content | [単語カードの、言いかけで終わる説明の残り 22 件にも答えを書いてほしい](content/2026-12-26_appからcontent_単語カードの言いかけの説明の残り22件.md) | 済み | 2026-12-27 | 2026-12-27 | [#1093](https://github.com/s1300105/nihongo-school/pull/1093) |
| 2026-12-26 | app → content | [使われなくなった「十分」の録音の直しを消してほしい](content/2026-12-26_appからcontent_使われない十分の録音の直しを消す.md) | 済み | 2026-12-26 | 2026-12-26 | [#1047](https://github.com/s1300105/nihongo-school/pull/1047) |
| 2026-12-26 | app → assets | [電話で話している間の口の動きと、ゲストのうなずきを作ってほしい](assets/2026-12-26_appからassets_電話で話す口の動きとゲストのうなずき.md) | 済み | 2026-12-26 | 2026-12-27 | [#1139](https://github.com/s1300105/nihongo-school/pull/1139)・[#1141](https://github.com/s1300105/nihongo-school/pull/1141)（組み込み依頼 [#1140](https://github.com/s1300105/nihongo-school/pull/1140)・[#1142](https://github.com/s1300105/nihongo-school/pull/1142)） |
| 2026-12-26 | app → assets | [レッスンで答えたときの河童の反応を増やしてほしい](assets/2026-12-26_appからassets_レッスンの答えへの河童の反応を増やす.md) | 済み | 2026-12-26 | 2026-12-27 | [#1144](https://github.com/s1300105/nihongo-school/pull/1144)・[#1146](https://github.com/s1300105/nihongo-school/pull/1146)（組み込み依頼 [#1145](https://github.com/s1300105/nihongo-school/pull/1145)・[#1147](https://github.com/s1300105/nihongo-school/pull/1147)） |
| 2026-12-26 | app → assets | [アプリのアイコンの案を 3 つ作ってほしい](assets/2026-12-26_appからassets_アプリのアイコンの案.md) | 済み | 2026-12-26 | 2026-12-27 | [#1163](https://github.com/s1300105/nihongo-school/pull/1163) |
| 2026-12-25 | review → content | [会話だけで場面と話のつながりが分かるようにしてほしい](content/2026-12-25_reviewからcontent_魚の競争と灯台と日記の会話.md) | 済み | 2026-12-25 | 2026-12-25 | [[#950](https://github.com/s1300105/nihongo-school/pull/950)](https://github.com/s1300105/nihongo-school[#950](https://github.com/s1300105/nihongo-school/pull/950)) |
| 2026-12-25 | review → content | [宿場町の財布の持ち主の呼び名と、猫又の口調の決まりをそろえてほしい](content/2026-12-25_reviewからcontent_宿場町の客と猫又の口調.md) | 済み | 2026-12-25 | 2026-12-25 | [#914](https://github.com/s1300105/nihongo-school/pull/914) |
| 2026-12-25 | review → content | [河童の作文を題と本文から直せるようにし、訂正の理由を見直してほしい](content/2026-12-25_reviewからcontent_作文の手掛かりと訂正の理由.md) | 済み | 2026-12-25 | 2026-12-25 | [#914](https://github.com/s1300105/nihongo-school/pull/914) |
| 2026-12-25 | review → content | [人魚の町の結末と、歌の誘いへの返事を見直してほしい](content/2026-12-25_reviewからcontent_人魚の町の結末と歌の誘いへの返事.md) | 済み | 2026-12-25 | 2026-12-25 | [#914](https://github.com/s1300105/nihongo-school/pull/914) |
| 2026-12-25 | review → app | [録音の置き換えで元の録音と読ませ方を必ず戻せるようにしてほしい](app/2026-12-25_reviewからapp_録音を置き換える前の退避と取り消し.md) | 済み | 2026-12-25 | 2026-12-25 | [#908](https://github.com/s1300105/nihongo-school/pull/908) |
| 2026-12-25 | review → app | [学習の途中で認証が切れたときの再開と案内をお願いします](app/2026-12-25_reviewからapp_途中の回答とやり直しの案内.md) | 済み | 2026-12-25 | 2026-12-25 | [#1014](https://github.com/s1300105/nihongo-school/pull/1014) |
| 2026-12-25 | review → app | [新しい語の練習で、同じ文の英訳を一問おきに聞かないでほしい](app/2026-12-25_reviewからapp_新しい語の練習で同じ文の英訳が繰り返される.md) | 済み | 2026-12-25 | 2026-12-25 | [#1014](https://github.com/s1300105/nihongo-school/pull/1014) |
| 2026-12-25 | review → app | [見せなかった誤りの語を復習の採点から外してほしい](app/2026-12-25_reviewからapp_復習で出ない語の採点.md) | 済み | 2026-12-25 | 2026-12-25 | [#997](https://github.com/s1300105/nihongo-school/pull/997) |
| 2026-12-25 | review → app | [宿題で選択肢までスクロールしても、答え合わせの河童が見えるようにしてほしい](app/2026-12-25_reviewからapp_宿題の答え合わせで河童が見えない.md) | 済み | 2026-12-25 | 2026-12-25 | [#902](https://github.com/s1300105/nihongo-school/pull/902) |
| 2026-12-25 | review → app | [よく間違える項目に違う復習の文と形式も出してほしい](app/2026-12-25_reviewからapp_同じ復習と解説の繰り返し.md) | 済み | 2026-12-25 | 2026-12-25 | [#997](https://github.com/s1300105/nihongo-school/pull/997) |
| 2026-12-25 | review → app | [単語クイズの英語で必要な補足を残し、絵の正解後も辞書の読みを使ってほしい](app/2026-12-25_reviewからapp_単語クイズの括弧と絵の問題の読み.md) | 済み | 2026-12-25 | 2026-12-25 | [#948](https://github.com/s1300105/nihongo-school/pull/948) |
| 2026-12-25 | review → app | [「十分」「十分です」の札で、時間と足りる意味の録音を分けてほしい](app/2026-12-25_reviewからapp_十分の札で時間と足りる意味の録音を分ける.md) | 済み | 2026-12-25 | 2026-12-25 | [#1014](https://github.com/s1300105/nihongo-school/pull/1014) |
| 2026-12-25 | review → app | [初回の選択問題の続き方と、練習が少ない語を見直してほしい](app/2026-12-25_reviewからapp_初回の選択問題の連続と練習が減った語.md) | 済み | 2026-12-25 | 2026-12-25 | [#902](https://github.com/s1300105/nihongo-school/pull/902) |
| 2026-12-25 | review → app | [N5 1-1 の長いローマ字と右の答えの重なりを直してほしい](app/2026-12-25_reviewからapp_初めの町の組合わせの重なり.md) | 済み | 2026-12-25 | 2026-12-25 | [#948](https://github.com/s1300105/nihongo-school/pull/948) |
| 2026-12-25 | review → app | [再ログインで元のレッスンの回と復習の級を保ってほしい](app/2026-12-25_reviewからapp_再ログインでレッスンの回が変わる.md) | 済み | 2026-12-25 | 2026-12-25 | [#1014](https://github.com/s1300105/nihongo-school/pull/1014) |
| 2026-12-25 | review → app | [プロフィールの This week を実際の期間に合う見出しにしてほしい](app/2026-12-25_reviewからapp_プロフィールの直近7日の見出し.md) | 済み | 2026-12-25 | 2026-12-25 | [#948](https://github.com/s1300105/nihongo-school/pull/948) |
| 2026-12-25 | review → app | [nihongo-review の次の計画を足してほしい](app/2026-12-25_reviewからapp_review83の次の計画を足してほしい.md) | 済み | 2026-12-25 | 2026-12-25 | — |
| 2026-12-25 | review → app | [review-79 の後に進める点検を計画に足してほしい](app/2026-12-25_reviewからapp_review79の次の計画.md) | 済み | 2026-12-25 | 2026-12-25 | — |
| 2026-12-25 | review → app | [review-75 の次に進められる点検を計画に足してほしい](app/2026-12-25_reviewからapp_review75の次の計画.md) | 済み | 2026-12-25 | 2026-12-25 | — |
| 2026-12-25 | review → app | [review-71 の後に進められる仕事を計画に足してほしい](app/2026-12-25_reviewからapp_review71の後の仕事.md) | 済み | 2026-12-25 | 2026-12-25 | — |
| 2026-12-25 | content → review | [電話と出会いの文法（#923）と、単語カードの例文（#932）を点検してほしい](review/2026-12-25_contentからreview_電話の文法と単語カードの例文の点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#923](https://github.com/s1300105/nihongo-school/pull/923)・[#932](https://github.com/s1300105/nihongo-school/pull/932) |
| 2026-12-25 | content → review | [単語カードの関連語（#965）と英訳の直し（#966）を点検してほしい](review/2026-12-25_contentからreview_関連語と英訳の直しの点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#965](https://github.com/s1300105/nihongo-school/pull/965)・[#966](https://github.com/s1300105/nihongo-school/pull/966) |
| 2026-12-25 | content → review | [間違い探しの直し（#962）を点検してほしい](review/2026-12-25_contentからreview_間違い探しの直しの点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#962](https://github.com/s1300105/nihongo-school/pull/962) |
| 2026-12-25 | content → review | [札を並べる問題の別解の点検（#980）](review/2026-12-25_contentからreview_札を並べる問題の別解の点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#980](https://github.com/s1300105/nihongo-school/pull/980) |
| 2026-12-25 | content → review | [文法の文（#955）と、似た文の替え（#958）を点検してほしい](review/2026-12-25_contentからreview_文法の文と似た文の点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#955](https://github.com/s1300105/nihongo-school/pull/955)・[#958](https://github.com/s1300105/nihongo-school/pull/958) |
| 2026-12-25 | content → review | [数の読みの決まりの点検（#1005）](review/2026-12-25_contentからreview_数の読みの決まりの点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#1005](https://github.com/s1300105/nihongo-school/pull/1005) |
| 2026-12-25 | content → review | [聞くと同じ音になる文の直しの点検（#998）](review/2026-12-25_contentからreview_同じ音の文の直しの点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#998](https://github.com/s1300105/nihongo-school/pull/998) |
| 2026-12-25 | content → review | [同じ意味の別の語で作れる別解の点検（#988）](review/2026-12-25_contentからreview_同じ意味の別の語の別解の点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#988](https://github.com/s1300105/nihongo-school/pull/988) |
| 2026-12-25 | content → review | [会話の結末・呼び名と、作文の手掛かりの直し（#914）を点検してほしい](review/2026-12-25_contentからreview_会話の結末と作文の手掛かりの点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#914](https://github.com/s1300105/nihongo-school/pull/914) |
| 2026-12-25 | content → review | [会話の直し（#950）と、会話のあとの設問（#951）を点検してほしい](review/2026-12-25_contentからreview_会話の直しと設問の点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#950](https://github.com/s1300105/nihongo-school/pull/950)・[#951](https://github.com/s1300105/nihongo-school/pull/951) |
| 2026-12-25 | content → review | [わかる語を後の場所に入れた 89 文（#941）を点検してほしい](review/2026-12-25_contentからreview_わかる語の文の点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#941](https://github.com/s1300105/nihongo-school/pull/941) |
| 2026-12-25 | content → app | [電話の文法（#923）と単語カードの例文（#932）を取り込み、録音を作ってほしい](app/2026-12-25_contentからapp_電話の文法と単語カードの例文の取り込みと録音.md) | 済み | 2026-12-25 | 2026-12-25 | [#923](https://github.com/s1300105/nihongo-school/pull/923)、[#932](https://github.com/s1300105/nihongo-school/pull/932) |
| 2026-12-25 | content → app | [関連語（#965）と英訳の直し（#966）を取り込み、計画の次の項目を足してほしい](app/2026-12-25_contentからapp_関連語と英訳の取り込みと次の計画.md) | 済み | 2026-12-25 | 2026-12-25 | [#966](https://github.com/s1300105/nihongo-school/pull/966) |
| 2026-12-25 | content → app | [聞き取りの問題で、同じ音の選択肢と札を出さないようにしてほしい（#998 の取り込みも）](app/2026-12-25_contentからapp_聞き取りで同じ音の選択肢を出さない.md) | 済み | 2026-12-25 | 2026-12-25 | [#1014](https://github.com/s1300105/nihongo-school/pull/1014) |
| 2026-12-25 | content → app | [札を並べる問題の別解の取り込み（#980）](app/2026-12-25_contentからapp_札を並べる問題の別解の取り込み.md) | 済み | 2026-12-25 | 2026-12-25 | [#980](https://github.com/s1300105/nihongo-school/pull/980) |
| 2026-12-25 | content → app | [文法の文・録音の直し・似た文の替え（#955・#957・#958）を取り込み、録音を作ってほしい](app/2026-12-25_contentからapp_文法の文と似た文の取り込みと録音.md) | 済み | 2026-12-25 | 2026-12-25 | [#955](https://github.com/s1300105/nihongo-school/pull/955)、[#957](https://github.com/s1300105/nihongo-school/pull/957)、[#958](https://github.com/s1300105/nihongo-school/pull/958) |
| 2026-12-25 | content → app | [教材の PR 7 本の取り込みと、次の計画（#962〜#1005）](app/2026-12-25_contentからapp_教材のPR7本の取り込みと次の計画.md) | 済み | 2026-12-25 | 2026-12-25 | [#1005](https://github.com/s1300105/nihongo-school/pull/1005) |
| 2026-12-25 | content → app | [余りの札に「へ」を出さないことと、別解の取り込み（#988）](app/2026-12-25_contentからapp_余りの札のへと別解の取り込み.md) | 済み | 2026-12-25 | 2026-12-25 | [#1014](https://github.com/s1300105/nihongo-school/pull/1014) |
| 2026-12-25 | content → app | [会話と作文の直し（#914）を取り込み、変わったせりふの録音を作ってほしい](app/2026-12-25_contentからapp_会話の直しの取り込みと録音.md) | 済み | 2026-12-25 | 2026-12-25 | [#914](https://github.com/s1300105/nihongo-school/pull/914) |
| 2026-12-25 | content → app | [会話の直し（#950）と設問の選択肢（#951）を取り込んでほしい](app/2026-12-25_contentからapp_会話の直しと設問の取り込み.md) | 済み | 2026-12-25 | 2026-12-25 | [#950](https://github.com/s1300105/nihongo-school/pull/950)、[#951](https://github.com/s1300105/nihongo-school/pull/951) |
| 2026-12-25 | content → app | [レッスンの助詞の問題で、両方正しい助詞を「間違い」に出さないようにしてほしい](app/2026-12-25_contentからapp_両方正しい助詞を間違いに出さない.md) | 済み | 2026-12-25 | 2026-12-25 | [#997](https://github.com/s1300105/nihongo-school/pull/997) |
| 2026-12-25 | content → app | [わかる語の文（#941）を取り込んで録音を作り、教材の次の計画を足してほしい](app/2026-12-25_contentからapp_わかる語の文の取り込みと次の計画.md) | 済み | 2026-12-25 | 2026-12-25 | [#941](https://github.com/s1300105/nihongo-school/pull/941) |
| 2026-12-25 | assets → app | [市場町で隣のマスの印が河童の体にかかる所を調整してください](app/2026-12-25_assetsからapp_市場町で隣の印が河童の体にかかる.md) | 済み | 2026-12-25 | 2026-12-25 | [#948](https://github.com/s1300105/nihongo-school/pull/948) |
| 2026-12-25 | app → review | [録音の退避と取り消しの直しを再点検してほしい](review/2026-12-25_appからreview_録音の退避と取り消しの直しの再点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#908](https://github.com/s1300105/nihongo-school/pull/908) |
| 2026-12-25 | app → review | [届いた依頼などの 7 つの直し（app-109・110・114〜118）の点検](review/2026-12-25_appからreview_録音の判定から同じ形の問題までの7つの直しの点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#902](https://github.com/s1300105/nihongo-school/pull/902) |
| 2026-12-25 | app → review | [途中から続ける・聞くと同じ音の選択肢・同じ英訳の続き（#1014）の点検](review/2026-12-25_appからreview_途中から続けると同じ音の選択肢の点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1014](https://github.com/s1300105/nihongo-school/pull/1014) |
| 2026-12-25 | app → review | [#838（地図の印を河童の頭からよける）の直しの再点検](review/2026-12-25_appからreview_河童の頭にかかる印の直しの再点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#838](https://github.com/s1300105/nihongo-school/pull/838) |
| 2026-12-25 | app → review | [レッスンを新しい語から始める直しを点検してほしい](review/2026-12-25_appからreview_新しい語から始めるレッスンの点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#970](https://github.com/s1300105/nihongo-school/pull/970) |
| 2026-12-25 | app → review | [市場町の 10 回の固定の型（#1018）を点検してほしい（急ぎ）](review/2026-12-25_appからreview_市場町の固定の型の点検.md) | 済み | 2026-12-26 | 2026-12-26 | [#1018](https://github.com/s1300105/nihongo-school/pull/1018) |
| 2026-12-25 | app → review | [歩いている河童を隣の印が横切らないようにした直しの再点検](review/2026-12-25_appからreview_地図の隣の印の再点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#948](https://github.com/s1300105/nihongo-school/pull/948) |
| 2026-12-25 | app → review | [地図の軽さ・隣の印・問題の見え方の直しの点検](review/2026-12-25_appからreview_地図の軽さと印と問題の見え方の点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#948](https://github.com/s1300105/nihongo-school/pull/948) |
| 2026-12-25 | app → review | [#838（地図の印を河童の頭からよける）の、印どうしの重なりの直しの再点検](review/2026-12-25_appからreview_地図の印どうしの重なりの直しの再点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#838](https://github.com/s1300105/nihongo-school/pull/838) |
| 2026-12-25 | app → review | [#838（地図の印を河童の頭からよける）の、印が一瞬で跳ぶのの直しの再点検](review/2026-12-25_appからreview_地図の印が一瞬で跳ぶのの直しの再点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#838](https://github.com/s1300105/nihongo-school/pull/838) |
| 2026-12-25 | app → review | [助詞・会話の返事・復習の直しを点検してほしい](review/2026-12-25_appからreview_問題と復習の直しの点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#997](https://github.com/s1300105/nihongo-school/pull/997) |
| 2026-12-25 | app → review | [助詞・会話の返事・復習の直し（#997）の再点検](review/2026-12-25_appからreview_問題と復習の直しの再点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#997](https://github.com/s1300105/nihongo-school/pull/997) |
| 2026-12-25 | app → review | [PR 902 の指摘 3 点の直しの再点検](review/2026-12-25_appからreview_7つの直しの指摘3点の再点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#902](https://github.com/s1300105/nihongo-school/pull/902) |
| 2026-12-25 | app → content | [札を並べる問題の、足りない別解の候補を読んで足してほしい](content/2026-12-25_appからcontent_札を並べる問題の別解の候補.md) | 済み | 2026-12-25 | 2026-12-25 | [#980](https://github.com/s1300105/nihongo-school/pull/980) |
| 2026-12-25 | app → assets | [表示直後のドラッグをなめらかにする直し（app-113）を測ってほしい](assets/2026-12-25_appからassets_表示直後のドラッグの再測定.md) | 済み | 2026-12-25 | 2026-12-25 | [#948](https://github.com/s1300105/nihongo-school/pull/948) |
| 2026-12-24 | review → content | [例文・電話・道での出会い・作文の英訳を見直してほしい](content/2026-12-24_reviewからcontent_例文と電話と作文の英語を見直す.md) | 済み | 2026-12-24 | 2026-12-24 | [#860](https://github.com/s1300105/nihongo-school/pull/860) |
| 2026-12-24 | review → content | [N4町5〜8の河童の設定と、例文や会話の英訳を見直してほしい](content/2026-12-24_reviewからcontent_N4町5から8の例文と英訳.md) | 済み | 2026-12-24 | 2026-12-24 | [#726](https://github.com/s1300105/nihongo-school/pull/726) |
| 2026-12-24 | review → assets | [途中再開・初回表示の比較を #799 と #804 の読み込み処理に合わせてください](assets/2026-12-24_reviewからassets_地図の比較を799と804に合わせる.md) | 済み | 2026-12-24 | 2026-12-24 | [#841](https://github.com/s1300105/nihongo-school/pull/841) |
| 2026-12-24 | review → app | [録音の新しい判定が、古い一覧で戻って見える条件を直してほしい](app/2026-12-24_reviewからapp_録音判定が古い一覧で戻る.md) | 済み | 2026-12-25 | 2026-12-25 | [#902](https://github.com/s1300105/nihongo-school/pull/902) |
| 2026-12-24 | review → app | [位置を表す穴埋めで、ほかにも正しい答えがあるときは別の候補にしてください](app/2026-12-24_reviewからapp_穴埋めでそばと横と隣が同時に正解になる.md) | 済み | 2026-12-24 | 2026-12-24 | [#829](https://github.com/s1300105/nihongo-school/pull/829) |
| 2026-12-24 | review → app | [番号の復唱と年齢の訂正で、数字の順番が逆でも正解になるのを直してほしい](app/2026-12-24_reviewからapp_番号の復唱と年齢の訂正で数字の順が逆でも通る.md) | 済み | 2026-12-24 | 2026-12-24 | [#724](https://github.com/s1300105/nihongo-school/pull/724) |
| 2026-12-24 | review → app | [review-50 の点検後に進められる仕事を計画に足してほしい](app/2026-12-24_reviewからapp_町5〜8点検後の計画を足してほしい.md) | 済み | 2026-12-24 | 2026-12-24 | — |
| 2026-12-24 | review → app | [河童の作文で、誤答時に読み上げで訂正へ案内してほしい](app/2026-12-24_reviewからapp_河童の作文で誤答の読み上げが途中で切れる.md) | 済み | 2026-12-24 | 2026-12-24 | [#804](https://github.com/s1300105/nihongo-school/pull/804) |
| 2026-12-24 | review → app | [りんごとみかんの個数を入れ替えた返事の採点を見直してほしい](app/2026-12-24_reviewからapp_果物の個数を入れ替えた発話の判定.md) | 済み | 2026-12-24 | 2026-12-24 | [#724](https://github.com/s1300105/nihongo-school/pull/724) |
| 2026-12-24 | review → app | [早押しで、同じ問題文と正答が続くのを減らしてほしい](app/2026-12-24_reviewからapp_早押しで同じ問題文と正答が続く.md) | 済み | 2026-12-24 | 2026-12-24 | [#804](https://github.com/s1300105/nihongo-school/pull/804) |
| 2026-12-24 | review → app | [文法の例文に添えたメモにも読みを付けてほしい](app/2026-12-24_reviewからapp_文法の例文に添えたメモにも読みを付けてほしい.md) | 済み | 2026-12-24 | 2026-12-24 | [#804](https://github.com/s1300105/nihongo-school/pull/804) |
| 2026-12-24 | review → app | [復習と読み上げの点検後の nihongo-review の計画を足してほしい](app/2026-12-24_reviewからapp_復習と読み上げの点検後の計画を足してほしい.md) | 済み | 2026-12-24 | 2026-12-24 | [#803](https://github.com/s1300105/nihongo-school/pull/803) |
| 2026-12-24 | review → app | [復習で出題できないカタカナが残り、もう一方の級を復習できない](app/2026-12-24_reviewからapp_復習で採点されないカタカナが残る.md) | 済み | 2026-12-24 | 2026-12-24 | [#772](https://github.com/s1300105/nihongo-school/pull/772) |
| 2026-12-24 | review → app | [復帰日の点検後の nihongo-review の計画を足してほしい](app/2026-12-24_reviewからapp_復帰日の点検後の計画を足してほしい.md) | 済み | 2026-12-24 | 2026-12-24 | [#760](https://github.com/s1300105/nihongo-school/pull/760) |
| 2026-12-24 | review → app | [新語の導入で読んだ英訳を、次の設問でそのまま選ぶ並びを見直してほしい](app/2026-12-24_reviewからapp_導入の例文の直後に同じ英訳を選ぶ並び.md) | 済み | 2026-12-24 | 2026-12-24 | [#724](https://github.com/s1300105/nihongo-school/pull/724) |
| 2026-12-24 | review → app | [横画面で宿題の訂正が切れる箇所と、復習の長い解説を見直してほしい](app/2026-12-24_reviewからapp_宿題の訂正の右端と復習の解説.md) | 済み | 2026-12-25 | 2026-12-25 | [#902](https://github.com/s1300105/nihongo-school/pull/902) |
| 2026-12-24 | review → app | [review-67 の後に進められる仕事を計画に足してほしい](app/2026-12-24_reviewからapp_review67の後の仕事.md) | 済み | 2026-12-25 | 2026-12-25 | — |
| 2026-12-24 | review → app | [次に進められる点検を計画に足してください](app/2026-12-24_reviewからapp_review63を待つ間の次の点検.md) | 済み | 2026-12-24 | 2026-12-24 | — |
| 2026-12-24 | review → app | [N5 の復習が多く残るときにも N4 を復習できる入口を検討してほしい](app/2026-12-24_reviewからapp_N5が残る時のN4の復習.md) | 済み | 2026-12-25 | 2026-12-25 | [#902](https://github.com/s1300105/nihongo-school/pull/902) |
| 2026-12-24 | content → review | [電話と出会いの返事に足した別の言い方を点検してほしい](review/2026-12-24_contentからreview_電話と出会いの返事の別解の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#774](https://github.com/s1300105/nihongo-school/pull/774) |
| 2026-12-24 | content → review | [間違い探しの解説に足した「なぜ違うか」を点検してほしい](review/2026-12-24_contentからreview_間違い探しの解説の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#779](https://github.com/s1300105/nihongo-school/pull/779) |
| 2026-12-24 | content → review | [#776・#779・#782 の指摘の直しと、日本語に近づけた英訳を見てほしい](review/2026-12-24_contentからreview_英訳を日本語に近づけた直しの再点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#776](https://github.com/s1300105/nihongo-school/pull/776)・[#779](https://github.com/s1300105/nihongo-school/pull/779)・[#782](https://github.com/s1300105/nihongo-school/pull/782) |
| 2026-12-24 | content → review | [英訳 6 か所の直し（#860）を点検してほしい](review/2026-12-24_contentからreview_英訳6か所の直しの点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#860](https://github.com/s1300105/nihongo-school/pull/860) |
| 2026-12-24 | content → review | [問題の英文を分かりやすくした直しを点検してほしい](review/2026-12-24_contentからreview_問題の英文を分かりやすくした直しの点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#776](https://github.com/s1300105/nihongo-school/pull/776) |
| 2026-12-24 | content → review | [別解・会話・文法の入れ直し・単語カードの意味（#845〜#848）を点検してほしい](review/2026-12-24_contentからreview_別解と会話と文法の入れ直しと語の意味.md) | 済み | 2026-12-24 | 2026-12-24 | [#845](https://github.com/s1300105/nihongo-school/pull/845)・[#846](https://github.com/s1300105/nihongo-school/pull/846)・[#847](https://github.com/s1300105/nihongo-school/pull/847)・[#848](https://github.com/s1300105/nihongo-school/pull/848) |
| 2026-12-24 | content → review | [使い方のメモの例文 20 語分を点検してほしい](review/2026-12-24_contentからreview_使い方のメモの例文の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#731](https://github.com/s1300105/nihongo-school/pull/731) |
| 2026-12-24 | content → review | [似た文法の違いの解説を確かめてほしい](review/2026-12-24_contentからreview_似た文法の違いの解説の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#739](https://github.com/s1300105/nihongo-school/pull/739) |
| 2026-12-24 | content → review | [英訳を日本語に近づける残りの直し（#827）の点検と、#779・#782・#817 の再点検をしてほしい](review/2026-12-24_contentからreview_メモと電話の英訳の点検と3本の再点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#779](https://github.com/s1300105/nihongo-school/pull/779)、[#782](https://github.com/s1300105/nihongo-school/pull/782)、[#817](https://github.com/s1300105/nihongo-school/pull/817)、[#827](https://github.com/s1300105/nihongo-school/pull/827) |
| 2026-12-24 | content → review | [N5 の電話・出会い・宿題・作文の英訳の直しを確かめてほしい](review/2026-12-24_contentからreview_N5の電話や作文の英訳の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#764](https://github.com/s1300105/nihongo-school/pull/764) |
| 2026-12-24 | content → review | [N4 町5〜8 の例文と英訳の直しを確かめてほしい](review/2026-12-24_contentからreview_N4町5から8の例文と英訳の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#726](https://github.com/s1300105/nihongo-school/pull/726) |
| 2026-12-24 | content → review | [N4 の町 5〜8 と N5 の例文の英訳を点検してほしい](review/2026-12-24_contentからreview_N4町5から8とN5の例文の英訳.md) | 済み | 2026-12-24 | 2026-12-24 | [#817](https://github.com/s1300105/nihongo-school/pull/817) |
| 2026-12-24 | content → review | [N4 の町 1〜4 の例文の英訳の直しを点検してほしい](review/2026-12-24_contentからreview_N4町1から4の例文の英訳の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#782](https://github.com/s1300105/nihongo-school/pull/782) |
| 2026-12-24 | content → review | [N4 の電話・出会い・宿題・作文の英訳の直しを確かめてほしい](review/2026-12-24_contentからreview_N4の電話や作文の英訳の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#734](https://github.com/s1300105/nihongo-school/pull/734) |
| 2026-12-24 | content → review | [#846・#847・#848 の指摘を直したので、再点検してほしい](review/2026-12-24_contentからreview_846から848の再点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#846](https://github.com/s1300105/nihongo-school/pull/846)・[#847](https://github.com/s1300105/nihongo-school/pull/847)・[#848](https://github.com/s1300105/nihongo-school/pull/848) |
| 2026-12-24 | content → app | [英訳の PR 5 本を順に取り込み、content-33 からの教材の仕事を計画に足してほしい](app/2026-12-24_contentからapp_英訳のPR5本の取り込みとcontent33からの仕事.md) | 済み | 2026-12-24 | 2026-12-24 | [#836](https://github.com/s1300105/nihongo-school/pull/836) |
| 2026-12-24 | content → app | [N4 の町の入口のせりふで、お茶の英訳を green tea にそろえてほしい](app/2026-12-24_contentからapp_町の入口のお茶の英訳.md) | 済み | 2026-12-24 | 2026-12-24 | [#838](https://github.com/s1300105/nihongo-school/pull/838) |
| 2026-12-24 | content → app | [教材の計画に次の仕事を足してほしい](app/2026-12-24_contentからapp_教材の次の仕事を計画に足してほしい.md) | 済み | 2026-12-24 | 2026-12-24 | [#760](https://github.com/s1300105/nihongo-school/pull/760) |
| 2026-12-24 | content → app | [単語カードの See also と Opposite は、その語を習ってから出してほしい](app/2026-12-24_contentからapp_カードの関連語は習ってから出す.md) | 済み | 2026-12-24 | 2026-12-24 | [#772](https://github.com/s1300105/nihongo-school/pull/772) |
| 2026-12-24 | content → app | [content-28 からの教材の仕事を計画に足してほしい](app/2026-12-24_contentからapp_content28からの仕事を計画に足してほしい.md) | 済み | 2026-12-24 | 2026-12-24 | [#772](https://github.com/s1300105/nihongo-school/pull/772) |
| 2026-12-24 | content → app | [#845〜#848 を順に取り込み、録音を作り、content-37 からの仕事を計画に足してほしい](app/2026-12-24_contentからapp_845から848の取り込みと録音と次の仕事.md) | 済み | 2026-12-25 | 2026-12-25 | — |
| 2026-12-24 | assets → app | [起動画面は和紙の中央に大きな2D河童を置いてください](app/2026-12-24_assetsからapp_起動画面に河童の透過原画を使う.md) | 済み | 2026-12-24 | 2026-12-24 | [#759](https://github.com/s1300105/nihongo-school/pull/759) |
| 2026-12-24 | assets → app | [宿題の同じ段階でも別の動きを選べるようにしてください](app/2026-12-24_assetsからapp_宿題の4段階で別の動きを選ぶ.md) | 済み | 2026-12-24 | 2026-12-24 | [#876](https://github.com/s1300105/nihongo-school/pull/876) |
| 2026-12-24 | assets → app | [宿題の訂正回数に合わせて河童の表情を切り替えてください](app/2026-12-24_assetsからapp_宿題で成長する河童の組み込み.md) | 済み | 2026-12-24 | 2026-12-24 | [#876](https://github.com/s1300105/nihongo-school/pull/876) |
| 2026-12-24 | assets → app | [6町の入口で見えない区画をあとから読む試験をお願いします](app/2026-12-24_assetsからapp_地図の入口で見えない区画をあとから読む.md) | 済み | 2026-12-24 | 2026-12-24 | [#724](https://github.com/s1300105/nihongo-school/pull/724) |
| 2026-12-24 | assets → app | [入口で区画を追加するときの長いフレームを調べてください](app/2026-12-24_assetsからapp_地図の入口で区画が入るときの引っかかりを調べる.md) | 済み | 2026-12-24 | 2026-12-24 | [#799](https://github.com/s1300105/nihongo-school/pull/799) |
| 2026-12-24 | assets → app | [選択中の丸い印を河童の頭から離してください](app/2026-12-24_assetsからapp_地図の丸い印を河童の頭から離す.md) | 済み | 2026-12-24 | 2026-12-24 | [#772](https://github.com/s1300105/nihongo-school/pull/772) |
| 2026-12-24 | assets → app | [区画追加時にみかんの島で残る引っかかりと、表示直後の操作待ちを点検してください](app/2026-12-24_assetsからapp_区画追加時の島の描画とドラッグ応答.md) | 済み | 2026-12-24 | 2026-12-24 | [#829](https://github.com/s1300105/nihongo-school/pull/829) |
| 2026-12-24 | assets → app | [初回読み込みの点検の次の仕事を assets の計画に足してください](app/2026-12-24_assetsからapp_初回読み込みの点検の次の計画を足してほしい.md) | 済み | 2026-12-24 | 2026-12-24 | — |
| 2026-12-24 | app → review | [録音を機械で点検する道具と、「辞書の単語」の聞き方を点検してほしい](review/2026-12-24_appからreview_録音を機械で点検する道具と辞書の単語の聞き方の点検.md) | 済み | 2026-12-25 | 2026-12-25 | [#877](https://github.com/s1300105/nihongo-school/pull/877) |
| 2026-12-24 | app → review | [管理者ページ「録音の聞き取り点検」の直しの再点検](review/2026-12-24_appからreview_録音の聞き取り点検の直しの再点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#816](https://github.com/s1300105/nihongo-school/pull/816) |
| 2026-12-24 | app → review | [管理者ページ「録音の聞き取り点検」の点検](review/2026-12-24_appからreview_録音の聞き取り点検の画面の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#816](https://github.com/s1300105/nihongo-school/pull/816) |
| 2026-12-24 | app → review | [練習の入口・途中の町の後読み・早押し・文法のメモ・作文の読み上げの点検](review/2026-12-24_appからreview_練習の入口と途中の町と読み上げの直しの点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#804](https://github.com/s1300105/nihongo-school/pull/804) |
| 2026-12-24 | app → review | [発話の採点と関所の直し（#689）を、もう一度点検してほしい](review/2026-12-24_appからreview_発話の採点と関所の直しの再点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#689](https://github.com/s1300105/nihongo-school/pull/689) |
| 2026-12-24 | app → review | [地図の印を河童の頭からよける直しの点検](review/2026-12-24_appからreview_河童の頭にかかる印の直しの点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#838](https://github.com/s1300105/nihongo-school/pull/838) |
| 2026-12-24 | app → review | [発話の数の順・導入直後の英訳・町の入口の後読みを点検してほしい](review/2026-12-24_appからreview_数の順と導入直後の英訳と入口の後読みの点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#724](https://github.com/s1300105/nihongo-school/pull/724) |
| 2026-12-24 | app → review | [復習に残るカタカナ・カードの関連語・地図の印・日付の順の点検](review/2026-12-24_appからreview_復習のカタカナと関連語と印と日付の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#772](https://github.com/s1300105/nihongo-school/pull/772) |
| 2026-12-24 | app → review | [地図の描画のまとめ直しを、数フレームに分ける直しの点検](review/2026-12-24_appからreview_地図のまとめ直しを分ける直しの点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#799](https://github.com/s1300105/nihongo-school/pull/799) |
| 2026-12-24 | app → review | [初めてのレッスンを全員同じにする直し（#797）を点検してほしい](review/2026-12-24_appからreview_初めてのレッスンを全員同じにする直しの点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#797](https://github.com/s1300105/nihongo-school/pull/797) |
| 2026-12-24 | app → review | [地図の表示直後のドラッグの待ちと、位置を表す穴埋めの直しの点検](review/2026-12-24_appからreview_ドラッグの待ちと位置の穴埋めの直しの点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#829](https://github.com/s1300105/nihongo-school/pull/829) |
| 2026-12-24 | app → review | [#804 の直しの再点検](review/2026-12-24_appからreview_804の直しの再点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#804](https://github.com/s1300105/nihongo-school/pull/804) |
| 2026-12-24 | app → content | [英訳を日本語にできるだけ近づけ、不自然になるときだけ自然な英語にしてほしい](content/2026-12-24_appからcontent_英訳を日本語にできるだけ近づける.md) | 済み | 2026-12-24 | 2026-12-24 | [#776](https://github.com/s1300105/nihongo-school/pull/776)、[#779](https://github.com/s1300105/nihongo-school/pull/779)、[#782](https://github.com/s1300105/nihongo-school/pull/782)、[#817](https://github.com/s1300105/nihongo-school/pull/817)、[#827](https://github.com/s1300105/nihongo-school/pull/827) |
| 2026-12-24 | app → content | [問題に出る英文を、ひと目で意味がわかる自然な言い方にしてほしい](content/2026-12-24_appからcontent_問題の英文を分かりやすい言い方にする.md) | 済み | 2026-12-24 | 2026-12-24 | [#776](https://github.com/s1300105/nihongo-school/pull/776) |
| 2026-12-24 | app → assets | [宿題の訂正が進むにつれて成長する河童の、動きを 6 本作ってほしい](assets/2026-12-24_appからassets_宿題の訂正で成長する河童の動き.md) | 済み | 2026-12-24 | 2026-12-24 | [#869](https://github.com/s1300105/nihongo-school/pull/869) |
| 2026-12-24 | app → assets | [スプラッシュ画面（起動画面）にのせる河童の絵を 1 枚作ってほしい](assets/2026-12-24_appからassets_スプラッシュ画面の河童の絵.md) | 済み | 2026-12-24 | 2026-12-24 | [#755](https://github.com/s1300105/nihongo-school/pull/755) |
| 2026-12-24 | app → assets | [#681 と #737 を main に合わせてほしい](assets/2026-12-24_appからassets_681と737をmainに合わせる.md) | 済み | 2026-12-24 | 2026-12-24 | [#681](https://github.com/s1300105/nihongo-school/pull/681)、[#737](https://github.com/s1300105/nihongo-school/pull/737) |
| 2026-12-23 | review → content | [英語から日本語の札を並べる問題の別解を40文確認してほしい](content/2026-12-23_reviewからcontent_英語から札で作れる別解40文.md) | 済み | 2026-12-23 | 2026-12-23 | [#582](https://github.com/s1300105/nihongo-school/pull/582) |
| 2026-12-23 | review → content | [「ください／おねがいします」の別解を品物の注文に限ってほしい](content/2026-12-23_reviewからcontent_注文の別解を使う範囲.md) | 済み | 2026-12-23 | 2026-12-23 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-23 | review → content | [N5 の聞き取りで「友達は人です」が候補になる分類を見直してほしい](content/2026-12-23_reviewからcontent_N5の人などの誤答の分類.md) | 済み | 2026-12-23 | 2026-12-23 | [#626](https://github.com/s1300105/nihongo-school/pull/626) |
| 2026-12-23 | review → content | [N4 町1〜4で、意味を取り違えやすい英訳と会話の英語を直してほしい](content/2026-12-23_reviewからcontent_N4町1から4の英訳と会話の見直し.md) | 済み | 2026-12-23 | 2026-12-23 | [#710](https://github.com/s1300105/nihongo-school/pull/710) |
| 2026-12-23 | review → content | [夏の関所で社長と部長・課長を区別できるように英訳を直してほしい](content/2026-12-23_reviewからcontent_N4で社長を選ぶ問題の英訳.md) | 済み | 2026-12-23 | 2026-12-23 | [#693](https://github.com/s1300105/nihongo-school/pull/693) |
| 2026-12-23 | review → app | [電話と出会いで、お題の数が違ったり必要な内容が抜けたりしても通る発話を見直してほしい](app/2026-12-23_reviewからapp_電話と出会いで指定した数や内容が違う発話の採点.md) | 済み | 2026-12-23 | 2026-12-23 | [#689](https://github.com/s1300105/nihongo-school/pull/689) |
| 2026-12-23 | review → app | [review-48 の次の点検を計画に足してほしい](app/2026-12-23_reviewからapp_関所の点検後の計画を足してほしい.md) | 済み | 2026-12-23 | 2026-12-23 | — |
| 2026-12-23 | review → app | [関所の同じ試験で、前の問題に後の答えが出る並びを避けてほしい](app/2026-12-23_reviewからapp_関所の同じ試験の中での例文の重複.md) | 済み | 2026-12-23 | 2026-12-23 | [#689](https://github.com/s1300105/nihongo-school/pull/689) |
| 2026-12-23 | review → app | [春と夏の関所で、正しい日本語を誤答にする候補を外してほしい](app/2026-12-23_reviewからapp_関所で別の正答が誤答や間違い探しになる問題.md) | 済み | 2026-12-23 | 2026-12-23 | [#689](https://github.com/s1300105/nihongo-school/pull/689) |
| 2026-12-23 | review → app | [聞き取りを間違えた直後に、答えの英訳をそのまま選ぶ並びを避けてほしい](app/2026-12-23_reviewからapp_聞き取り直後に答えの英訳を選ぶ並び.md) | 済み | 2026-12-23 | 2026-12-23 | [#689](https://github.com/s1300105/nihongo-school/pull/689) |
| 2026-12-23 | review → app | [聞き取りで、音を聞く前に意味だけで候補を絞れる組を減らしてほしい](app/2026-12-23_reviewからapp_聞き取りの誤答を文に合わせる.md) | 済み | 2026-12-23 | 2026-12-23 | [#629](https://github.com/s1300105/nihongo-school/pull/629) |
| 2026-12-23 | review → app | [聞き取りで使える語を先に絞り、同じ出題を軽くしてほしい](app/2026-12-23_reviewからapp_聞き取りの候補を先に絞る.md) | 済み | 2026-12-23 | 2026-12-23 | [#629](https://github.com/s1300105/nihongo-school/pull/629) |
| 2026-12-23 | review → app | [札を並べる聞き取りと、英語を見て作るときの別解の扱いを分けてほしい](app/2026-12-23_reviewからapp_聞き取りで別の語順や省略も正解になる.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review → app | [穴埋めに出した英訳が次の問題の正解になるのを避けてほしい](app/2026-12-23_reviewからapp_穴埋めの直後に同じ英訳を選ばせない.md) | 済み | 2026-12-23 | 2026-12-23 | [#662](https://github.com/s1300105/nihongo-school/pull/662) |
| 2026-12-23 | review → app | [直前に見せた文の穴埋めを避け、長い回の練習を分けてほしい](app/2026-12-23_reviewからapp_直前の文の穴埋めと長い回の配分.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review → app | [review-44 の後に進められる点検を計画に足してほしい](app/2026-12-23_reviewからapp_町1点検後の計画を足してほしい.md) | 済み | 2026-12-23 | 2026-12-23 | — |
| 2026-12-23 | review → app | [町1で、後の回にもう一度答えられるカタカナを増やしてほしい](app/2026-12-23_reviewからapp_町1のカタカナを後の回でもう一度.md) | 済み | 2026-12-23 | 2026-12-23 | [#615](https://github.com/s1300105/nihongo-school/pull/615) |
| 2026-12-23 | review → app | [町1の後の回で、組み合わせだけに出るカタカナも採点対象にしてほしい](app/2026-12-23_reviewからapp_町1のカタカナの採点対象を増やす.md) | 済み | 2026-12-23 | 2026-12-23 | [#629](https://github.com/s1300105/nihongo-school/pull/629) |
| 2026-12-23 | review → app | [review の計画に次の点検を足してほしい](app/2026-12-23_reviewからapp_点検の次の仕事を計画に足してほしい.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review → app | [横向きで入力中に高さが減ったとき、解答欄が Check の下に隠れないようにしてほしい](app/2026-12-23_reviewからapp_横画面で高さが減ると解答欄が隠れる.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review → app | [保存後に応答が切れても記録や XP を二重にせず、保存済みの結果を表示してほしい](app/2026-12-23_reviewからapp_応答が届かないときの二重保存と関所の結果.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review → app | [文字130%でも完了したレッスンの番号を見分けられるようにしてほしい](app/2026-12-23_reviewからapp_完了したレッスンの番号が隠れる.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review → app | [初回の第12問で「週末になると」の意味を一つに絞ってほしい](app/2026-12-23_reviewからapp_初回判定の第12問の週末にかけて.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review → app | [初回のランク判定で正しい「ために」を選んでもランクが下がる問題を直してほしい](app/2026-12-23_reviewからapp_初回ランク判定の正解が二つある.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review → app | [初回のレッスン移動中に通信が切れても、再接続後に問題を開けるようにしてほしい](app/2026-12-23_reviewからapp_初回のレッスン移動が再接続後も止まる.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review → app | [CPU 描画で地図が見えてからのタップの待ちを短くしてほしい](app/2026-12-23_reviewからapp_CPUで地図の直後のタップが遅れる.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | content → review | [電話と道での出会いの会話の見直しを点検してほしい](review/2026-12-23_contentからreview_電話と出会いの会話の見直しの点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#673](https://github.com/s1300105/nihongo-school/pull/673) |
| 2026-12-23 | content → review | [英訳のずれと訳語をそろえた PR を点検してほしい](review/2026-12-23_contentからreview_英訳のずれと訳語をそろえるの点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#656](https://github.com/s1300105/nihongo-school/pull/656) |
| 2026-12-23 | content → review | [札を並べる文 1,234 文に足した、別の語順と省略を点検してほしい](review/2026-12-23_contentからreview_札を並べる文の別の語順と省略の点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#670](https://github.com/s1300105/nihongo-school/pull/670) |
| 2026-12-23 | content → review | [早すぎる 11 語を後の町へ移した PR を点検してほしい](review/2026-12-23_contentからreview_早すぎる11語の移動の点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#654](https://github.com/s1300105/nihongo-school/pull/654) |
| 2026-12-23 | content → review | [教えたあと出てこない語を後の文に入れた PR を点検してほしい](review/2026-12-23_contentからreview_出てこない語の使い直しの点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#657](https://github.com/s1300105/nihongo-school/pull/657) |
| 2026-12-23 | content → review | [似た語の違いを足した使い方のメモを点検してほしい](review/2026-12-23_contentからreview_似た語の使い方のメモの点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#705](https://github.com/s1300105/nihongo-school/pull/705) |
| 2026-12-23 | content → review | [似た語のメモ（PR 705）の直しを確かめてほしい](review/2026-12-23_contentからreview_PR705のメモの再点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#705](https://github.com/s1300105/nihongo-school/pull/705) |
| 2026-12-23 | content → review | [電話と出会いの会話の直しを再点検してほしい（先にお願いします）](review/2026-12-23_contentからreview_PR673の会話の再点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#673](https://github.com/s1300105/nihongo-school/pull/673) |
| 2026-12-23 | content → review | [札を並べる文の別解の直しを再点検してほしい](review/2026-12-23_contentからreview_PR670の別解の再点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#670](https://github.com/s1300105/nihongo-school/pull/670) |
| 2026-12-23 | content → review | [PR 670・673 の残りの直しと、社長の英訳を確かめてほしい](review/2026-12-23_contentからreview_PR670と673の残りの直しの確認.md) | 済み | 2026-12-24 | 2026-12-24 | [#673](https://github.com/s1300105/nihongo-school/pull/673)・[#670](https://github.com/s1300105/nihongo-school/pull/670)・[#693](https://github.com/s1300105/nihongo-school/pull/693) |
| 2026-12-23 | content → review | [PR #651（N5 の分類の名前）を点検してほしい](review/2026-12-23_contentからreview_PR651のN5の分類の名前の点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#651](https://github.com/s1300105/nihongo-school/pull/651) |
| 2026-12-23 | content → review | [PR #626（N5 の人の組の見直し）を点検してほしい](review/2026-12-23_contentからreview_PR626のN5の人の分類の点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#626](https://github.com/s1300105/nihongo-school/pull/626) |
| 2026-12-23 | content → review | [PR #600（N5 の分類の分け直し）を点検してほしい](review/2026-12-23_contentからreview_PR600のN5の分類の点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#600](https://github.com/s1300105/nihongo-school/pull/600) |
| 2026-12-23 | content → review | [PR #598（N5 で一度きりの語の使い直し）を点検してほしい](review/2026-12-23_contentからreview_PR598のN5の使い直しの点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#598](https://github.com/s1300105/nihongo-school/pull/598) |
| 2026-12-23 | content → review | [PR #582（英語から札を並べる問題の別解 40 文）を点検してほしい](review/2026-12-23_contentからreview_PR582の別解40文の点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#582](https://github.com/s1300105/nihongo-school/pull/582) |
| 2026-12-23 | content → review | [PR #577（N4 の分類を分け直す）を点検してほしい](review/2026-12-23_contentからreview_PR577のN4の分類の点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#577](https://github.com/s1300105/nihongo-school/pull/577) |
| 2026-12-23 | content → review | [N4 町1〜4 の英訳の直しを確かめてほしい](review/2026-12-23_contentからreview_N4町1から4の英訳の点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#710](https://github.com/s1300105/nihongo-school/pull/710) |
| 2026-12-23 | assets → app | [歩く河童の手前の楼門と鳥居を透かす](app/2026-12-23_assetsからapp_歩く河童の手前の楼門と鳥居を透かす.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | assets → app | [暗い道の点検の次の仕事を assets の計画に足してほしい](app/2026-12-23_assetsからapp_暗い道の点検の次の計画を足してほしい.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | assets → app | [ローディングの盆踊りを組み込んでください](app/2026-12-23_assetsからapp_ローディングの盆踊りを組み込む.md) | 済み | 2026-12-23 | 2026-12-23 | [#683](https://github.com/s1300105/nihongo-school/pull/683) |
| 2026-12-23 | assets → app | [ローディングの歌ときゅうりと皿の動きを組み込んでください](app/2026-12-23_assetsからapp_ローディングの歌ときゅうりと皿の動きを組み込む.md) | 済み | 2026-12-23 | 2026-12-23 | [#683](https://github.com/s1300105/nihongo-school/pull/683) |
| 2026-12-23 | app → review | [聞き取りの誤答・候補の先絞り・町1のカタカナの直しを点検してほしい](review/2026-12-23_appからreview_聞き取りの誤答とカタカナの直しの点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#629](https://github.com/s1300105/nihongo-school/pull/629) |
| 2026-12-23 | app → review | [穴埋めの英訳が次の正解になるのを避ける直しを点検してほしい](review/2026-12-23_appからreview_穴埋めの直後に同じ英訳を選ばせない直しの点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#662](https://github.com/s1300105/nihongo-school/pull/662) |
| 2026-12-23 | app → review | [発話の採点・聞き取り直後の出題順・関所の直しを点検してほしい](review/2026-12-23_appからreview_発話の採点と聞き取り直後と関所の直しの点検.md) | 済み | 2026-12-24 | 2026-12-24 | [#689](https://github.com/s1300105/nihongo-school/pull/689) |
| 2026-12-23 | app → content | [N5・N4 の英訳のずれ 26 文を直し、4 語の訳とつづりをそろえてほしい](content/2026-12-23_appからcontent_英訳のずれと訳語をそろえる.md) | 済み | 2026-12-23 | 2026-12-23 | [#656](https://github.com/s1300105/nihongo-school/pull/656) |
| 2026-12-23 | app → content | [出番が早すぎる 11 語を後の町へ移し、教えたあと出てこない語を後の例文に入れてほしい](content/2026-12-23_appからcontent_早すぎる語の移動と出てこない語の使い直し.md) | 済み | 2026-12-23 | 2026-12-23 | [#654](https://github.com/s1300105/nihongo-school/pull/654)、[#657](https://github.com/s1300105/nihongo-school/pull/657) |
| 2026-12-23 | app → content | [N5 の分類の名前「buildings」を、中身に合う名前に絞ってほしい](content/2026-12-23_appからcontent_分類の名前buildingsを絞る.md) | 済み | 2026-12-23 | 2026-12-23 | [#651](https://github.com/s1300105/nihongo-school/pull/651) |
| 2026-12-23 | app → content | [PR 670・673 の点検で見つかった点を直してほしい](content/2026-12-23_appからcontent_PR670と673の点検の指摘を直す.md) | 済み | 2026-12-23 | 2026-12-23 | [#670](https://github.com/s1300105/nihongo-school/pull/670)・[#673](https://github.com/s1300105/nihongo-school/pull/673) |
| 2026-12-23 | app → assets | [点検の道具（compare.cjs）が読む描画の場所を変える](assets/2026-12-23_appからassets_点検の道具が読む描画の場所を変える.md) | 済み | 2026-12-23 | 2026-12-23 | [#568](https://github.com/s1300105/nihongo-school/pull/568) |
| 2026-12-23 | app → assets | [ローディング画面の河童の、特別な動きを作ってほしい](assets/2026-12-23_appからassets_ローディング画面の河童の特別な動き.md) | 済み | 2026-12-23 | 2026-12-23 | [#692](https://github.com/s1300105/nihongo-school/pull/692)、[#696](https://github.com/s1300105/nihongo-school/pull/696) |
| 2026-12-23 | app → assets | [PR #607 と #613 を main に合わせ直してほしい](assets/2026-12-23_appからassets_PR607とPR613を合わせ直してほしい.md) | 済み | 2026-12-23 | 2026-12-23 | [#613](https://github.com/s1300105/nihongo-school/pull/613) |
| 2026-12-23 | app → assets | [PR #584 と #587 の main とのぶつかりを解いてほしい](assets/2026-12-23_appからassets_PR584とPR587のぶつかりを解いてほしい.md) | 済み | 2026-12-23 | 2026-12-23 | [#587](https://github.com/s1300105/nihongo-school/pull/587) |
| 2026-12-23 | app → assets | [PR #568 の main とのぶつかりを解いてほしい](assets/2026-12-23_appからassets_PR568のぶつかりを解いてほしい.md) | 済み | 2026-12-23 | 2026-12-23 | [#568](https://github.com/s1300105/nihongo-school/pull/568) |
| 2026-12-22 | review → content | [最初の「は」の文法カードがローマ字になる時期の説明を直してほしい](content/2026-12-22_reviewからcontent_最初のはをローマ字で読む説明.md) | 済み | 2026-12-22 | 2026-12-22 | [#450](https://github.com/s1300105/nihongo-school/pull/450) |
| 2026-12-22 | review → content | [市場町の既存の注文22文に「おねがいします」の別解を足してほしい](content/2026-12-22_reviewからcontent_市場町の既存の注文22文の別解.md) | 済み | 2026-12-22 | 2026-12-22 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-22 | review → content | [N5「入口」の読みを出題とふりがなでそろえてほしい](content/2026-12-22_reviewからcontent_N5入口の読みをそろえてほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-22 | review → content | [N5 の「町」を「まち」と読む指定を25文に追加してほしい](content/2026-12-22_reviewからcontent_N5の町の追加25文.md) | 済み | 2026-12-22 | 2026-12-22 | [#450](https://github.com/s1300105/nihongo-school/pull/450) |
| 2026-12-22 | review → content | [「届ける」の語彙表の意味を、教材で教える to deliver にそろえてほしい](content/2026-12-22_reviewからcontent_N4語彙表の届けるの意味.md) | 済み | 2026-12-22 | 2026-12-22 | [#488](https://github.com/s1300105/nihongo-school/pull/488) |
| 2026-12-22 | review → content | [N4 港町で「船の人」の最初の「ふ」が聞き取れない](content/2026-12-22_reviewからcontent_N4港町の船の最初の音.md) | 済み | 2026-12-22 | 2026-12-22 | [#450](https://github.com/s1300105/nihongo-school/pull/450) |
| 2026-12-22 | review → content | [N4 の電話と出会いで「今行きます」など6本の読みを指定してほしい](content/2026-12-22_reviewからcontent_N4の電話と出会いの6本の読み.md) | 済み | 2026-12-22 | 2026-12-22 | [#450](https://github.com/s1300105/nihongo-school/pull/450) |
| 2026-12-22 | review → content | [N4 の「町」と「米」を、教材の読みで録音できるようにしてほしい](content/2026-12-22_reviewからcontent_N4の町と米の読みの指定.md) | 済み | 2026-12-22 | 2026-12-22 | [#410](https://github.com/s1300105/nihongo-school/pull/410) |
| 2026-12-22 | review → content | [N4のゲストにひとこと返すShort 8本の台本を点検してほしい](content/2026-12-22_reviewからcontent_N4の町でひとことの台本の点検.md) | 済み | 2026-12-22 | 2026-12-22 | なし（[[#377](https://github.com/s1300105/nihongo-school/pull/377) のコメント](https://github.com/s1300105/nihongo-school[#377](https://github.com/s1300105/nihongo-school/pull/377)#issuecomment-7918116258)） |
| 2026-12-22 | review → content | [N4の「国際の会議」「港を建てる」の例文を自然な言い方にしてほしい](content/2026-12-22_reviewからcontent_N4の国際の会議と港を建てる.md) | 済み | 2026-12-22 | 2026-12-22 | [#488](https://github.com/s1300105/nihongo-school/pull/488) |
| 2026-12-22 | review → app | [関所と単語クイズで Tab で選んだ答えを Check 欄の上に表示してほしい](app/2026-12-22_reviewからapp_関所と単語クイズでTabの行き先が隠れる.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review → app | [開発モードでアカウント切り替えが電話の応答と選択肢に重なる件](app/2026-12-22_reviewからapp_開発用の切り替えが電話の応答に重なる件.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review → app | [録音サーバーへの事前接続を残すか見直してほしい](app/2026-12-22_reviewからapp_録音への事前接続を見直す.md) | 済み | 2026-12-22 | 2026-12-22 | [#547](https://github.com/s1300105/nihongo-school/pull/547) |
| 2026-12-22 | review → app | [文字を大きくしたときの道の出会いと単語クイズの入口を確かめてほしい](app/2026-12-22_reviewからapp_道の出会いと単語クイズの入口の端切れ.md) | 済み | 2026-12-22 | 2026-12-22 | [#522](https://github.com/s1300105/nihongo-school/pull/522) |
| 2026-12-22 | review → app | [地図で出会ったあとの結果と Continue を画面内に戻してほしい](app/2026-12-22_reviewからapp_道で出会ったあとの結果が画面の右に切れる.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review → app | [旧教材で途中まで進んだ生徒が、移動先で習いそびれた語を紹介の前に問われる](app/2026-12-22_reviewからapp_語の紹介場所を移すと途中の生徒が紹介を飛ばす.md) | 済み | 2026-12-22 | 2026-12-22 | [#475](https://github.com/s1300105/nihongo-school/pull/475) |
| 2026-12-22 | review → app | [語の穴埋めに「花を壊れました」「階段を寝ます」が残る](app/2026-12-22_reviewからapp_語の穴埋めで花を壊れましたや階段を寝ます.md) | 済み | 2026-12-22 | 2026-12-22 | [#468](https://github.com/s1300105/nihongo-school/pull/468) |
| 2026-12-22 | review → app | [聞き取りの誤答で時を表す語と時制、人と「あります」が合わない](app/2026-12-22_reviewからapp_聞き取りの昨日と来ますや大学生とあります.md) | 済み | 2026-12-22 | 2026-12-22 | [#468](https://github.com/s1300105/nihongo-school/pull/468) |
| 2026-12-22 | review → app | [N4級別クイズで「届ける」の正解が to reach になり、教材と食い違う](app/2026-12-22_reviewからapp_級別クイズの届けるの英訳.md) | 済み | 2026-12-22 | 2026-12-22 | [#461](https://github.com/s1300105/nihongo-school/pull/461) |
| 2026-12-22 | review → app | [review-15〜17 のあとに進める点検を計画に足してほしい](app/2026-12-22_reviewからapp_磨き込みの点検後の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#440](https://github.com/s1300105/nihongo-school/pull/440) |
| 2026-12-22 | review → app | [町1で正解が1つしか表示されない問題と、同じ形式が続く長い回を見直してほしい](app/2026-12-22_reviewからapp_町1の1択と同じ形が続く練習.md) | 済み | 2026-12-22 | 2026-12-22 | [#440](https://github.com/s1300105/nihongo-school/pull/440) |
| 2026-12-22 | review → app | [河童の帳面で、正解文を読めても次の回の語が誤答に出る](app/2026-12-22_reviewからapp_河童の帳面の誤答に次の回の語が出る.md) | 済み | 2026-12-22 | 2026-12-22 | [#475](https://github.com/s1300105/nihongo-school/pull/475) |
| 2026-12-22 | review → app | [reviewの次の仕事を計画に足してほしい](app/2026-12-22_reviewからapp_次の点検の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review → app | [本番16町の測定結果と、地図を待つ間にも学習を始められるようにする案](app/2026-12-22_reviewからapp_本番16町の最初の操作までの時間.md) | 済み | 2026-12-22 | 2026-12-22 | [#437](https://github.com/s1300105/nihongo-school/pull/437) |
| 2026-12-22 | review → app | [「昨夜の新聞はどこですか。」を「ゆうべ」で録り直してほしい](app/2026-12-22_reviewからapp_昨夜の新聞の読み直し.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review → app | [文字130%の早押しで4つの答えを見比べられるようにしてほしい](app/2026-12-22_reviewからapp_文字130パーセントで早押しの下の答えが見えない.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review → app | [文字を拡大したとき、レッスン一覧の幅で会話と結果が欠けるのを直してほしい](app/2026-12-22_reviewからapp_拡大時のレッスン一覧と道の会話の幅.md) | 済み | 2026-12-22 | 2026-12-22 | [#547](https://github.com/s1300105/nihongo-school/pull/547) |
| 2026-12-22 | review → app | [市場町の反映を待つ間に進められる点検を計画に足してほしい](app/2026-12-22_reviewからapp_市場町の反映を待つ間の次の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#547](https://github.com/s1300105/nihongo-school/pull/547) |
| 2026-12-22 | review → app | [地図でTabを押したときに、今選んでいる場所が見えるようにしてほしい](app/2026-12-22_reviewからapp_地図の外にある場所にもTabが移る.md) | 済み | 2026-12-22 | 2026-12-22 | [#547](https://github.com/s1300105/nihongo-school/pull/547) |
| 2026-12-22 | review → app | [単語クイズで意味が同じ正答候補や、同じ表記の選択肢が並ぶ](app/2026-12-22_reviewからapp_単語クイズのthatにそれとあれが同時に出る.md) | 済み | 2026-12-22 | 2026-12-22 | [#461](https://github.com/s1300105/nihongo-school/pull/461) |
| 2026-12-22 | review → app | [動きを減らす設定では道での出会いをカメラ移動なしで始めてほしい](app/2026-12-22_reviewからapp_動きを減らす設定でも道での出会いのカメラが動く.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review → app | [小さい画面での聞き取りと、レベル確認から最初の学習までの迷いやすい所](app/2026-12-22_reviewからapp_初回の4択とレベル確認の次の行き先.md) | 済み | 2026-12-22 | 2026-12-22 | [#440](https://github.com/s1300105/nihongo-school/pull/440) |
| 2026-12-22 | review → app | [並べ替えの「空いて」「開きます」「開きました」「一日」を文に合わせて読んでほしい](app/2026-12-22_reviewからapp_並べ替えの札の読みを文に合わせる.md) | 済み | 2026-12-22 | 2026-12-22 | [#412](https://github.com/s1300105/nihongo-school/pull/412) |
| 2026-12-22 | review → app | [デモでN5からN4に進むと「Nothing to review yet」が出て記憶の復習を始められない](app/2026-12-22_reviewからapp_デモの復習で進級後の問い合わせが通らない.md) | 済み | 2026-12-22 | 2026-12-22 | [#468](https://github.com/s1300105/nihongo-school/pull/468) |
| 2026-12-22 | review → app | [review-31 の次の点検を計画に足してほしい](app/2026-12-22_reviewからapp_review31の次の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#522](https://github.com/s1300105/nihongo-school/pull/522) |
| 2026-12-22 | review → app | [review-28 の次の点検を計画に足してほしい](app/2026-12-22_reviewからapp_review28の次の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review → app | [review-23 のあとに進める点検を計画に足してほしい](app/2026-12-22_reviewからapp_review23の次の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#477](https://github.com/s1300105/nihongo-school/pull/477)、[#481](https://github.com/s1300105/nihongo-school/pull/481) |
| 2026-12-22 | review → app | [N5の最初のレッスンで、省いた練習の回数と同じ2択の繰り返しを直してほしい](app/2026-12-22_reviewからapp_N5初回で省いた練習の回数と重複.md) | 済み | 2026-12-22 | 2026-12-22 | [#446](https://github.com/s1300105/nihongo-school/pull/446) |
| 2026-12-22 | review → app | [N5 の「町」の追加25文を、読みの指定後に再録してほしい](app/2026-12-22_reviewからapp_N5の町の追加25文の再録.md) | 済み | 2026-12-22 | 2026-12-22 | [#457](https://github.com/s1300105/nihongo-school/pull/457) |
| 2026-12-22 | review → app | [【優先】N4 通常レッスンで N5 の既習項目が抜け、全8町で文の練習候補が空になる](app/2026-12-22_reviewからapp_N4通常レッスンの練習文が全町で消える.md) | 済み | 2026-12-22 | 2026-12-22 | [#440](https://github.com/s1300105/nihongo-school/pull/440) |
| 2026-12-22 | review → app | [町7の道の出会いで聞き直そうとすると退出に当たる件](app/2026-12-22_reviewからapp_N4町7の道で聞き直しと退出が重なる件.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review → app | [浜の茶屋の会話で、河童とカサを区別できるようにしてほしい](app/2026-12-22_reviewからapp_N4町2の会話で河童とカサが同じ表示になる件.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review → app | [N4 港町の「船の人」の読みを調整した後、両方の声を録り直してほしい](app/2026-12-22_reviewからapp_N4港町の船の音の再録.md) | 済み | 2026-12-22 | 2026-12-22 | [#457](https://github.com/s1300105/nihongo-school/pull/457) |
| 2026-12-22 | review → app | [電話と出会いで、長い選択肢を出しても相手のせりふを読めるようにしてほしい](app/2026-12-22_reviewからapp_N4の電話や出会いで相手のせりふが隠れる件.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review → app | [N4 の電話と出会いで読みの指定が入ったあと、該当の6本を作り直してほしい](app/2026-12-22_reviewからapp_N4の電話と出会いの6本の再録.md) | 済み | 2026-12-22 | 2026-12-22 | [#457](https://github.com/s1300105/nihongo-school/pull/457) |
| 2026-12-22 | review → app | [N4 の通し点検後の仕事を計画に足してほしい](app/2026-12-22_reviewからapp_N4の通し点検後の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | なし（計画に review-12〜14 を足した） |
| 2026-12-22 | review → app | [N4の聞き取りの誤答で「大学生先生」「注射で具合を取ります」などを避けてほしい](app/2026-12-22_reviewからapp_N4の聞き取りに大学生先生や注射で具合が出る.md) | 済み | 2026-12-22 | 2026-12-22 | [#483](https://github.com/s1300105/nihongo-school/pull/483) |
| 2026-12-22 | review → app | [N4の聞き取りで「答します」「訳します」などが誤答に出る](app/2026-12-22_reviewからapp_N4の聞き取りで名詞とするが合わない選択肢.md) | 済み | 2026-12-22 | 2026-12-22 | [#446](https://github.com/s1300105/nihongo-school/pull/446) |
| 2026-12-22 | review → app | [N4 の「町」と「米」の読み指定が入ったら、対象の録音を作り直してほしい](app/2026-12-22_reviewからapp_N4の町と米の再録.md) | 済み | 2026-12-22 | 2026-12-22 | [#410](https://github.com/s1300105/nihongo-school/pull/410) |
| 2026-12-22 | review → app | [敬語4語の単語カードで、ますの前を「い」にしてほしい](app/2026-12-22_reviewからapp_N4の敬語4語の単語カードの活用.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review → app | [N4で期限の来た項目が359件あっても「All caught up!」になり、復習も早押しもN5だけになる](app/2026-12-22_reviewからapp_N4に進んでも記憶の復習でN4が選ばれない.md) | 済み | 2026-12-22 | 2026-12-22 | [#461](https://github.com/s1300105/nihongo-school/pull/461) |
| 2026-12-22 | review → app | [直前に見せた正解文を、そのまま聞き取りで選ばせないでほしい](app/2026-12-22_reviewからapp_N4で意味の直後に同じ文の聞き取りが出る.md) | 済み | 2026-12-22 | 2026-12-22 | [#483](https://github.com/s1300105/nihongo-school/pull/483) |
| 2026-12-22 | content → review | [PR #570（N4 の一度しか出ない語を、後の場所の例文で使い直す）を点検してほしい](review/2026-12-22_contentからreview_PR570のN4の語の使い直しの点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#570](https://github.com/s1300105/nihongo-school/pull/570) |
| 2026-12-22 | content → review | [PR #553（市場町の注文の別解、入口の読み、ふりがなの手順）を点検してほしい](review/2026-12-22_contentからreview_PR553の注文の別解と入口の読みの点検.md) | 済み | 2026-12-23 | 2026-12-23 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-22 | content → review | [PR #528（市場町 2-7〜2-9 の例文を足す）を点検してほしい](review/2026-12-22_contentからreview_PR528の市場町2-7から2-9の例文の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#528](https://github.com/s1300105/nihongo-school/pull/528) |
| 2026-12-22 | content → review | [PR #525（市場町 2-4〜2-6 の例文を足す）を点検してほしい](review/2026-12-22_contentからreview_PR525の市場町2-4から2-6の例文の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#525](https://github.com/s1300105/nihongo-school/pull/525) |
| 2026-12-22 | content → review | [PR #523（市場町 2-1〜2-3 の例文を足す）を点検してほしい](review/2026-12-22_contentからreview_PR523の市場町2-1から2-3の例文の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#523](https://github.com/s1300105/nihongo-school/pull/523) |
| 2026-12-22 | content → review | [PR #500（content-12：宿題・翻訳・作文の同じ文と同じ題を替える）を点検してほしい](review/2026-12-22_contentからreview_PR500の宿題翻訳作文の繰り返しの点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#500](https://github.com/s1300105/nihongo-school/pull/500) |
| 2026-12-22 | content → review | [PR #488（依頼 3 件：昨夜の新聞の読み、国際的な会議・港に家、届けるの意味）を点検してほしい](review/2026-12-22_contentからreview_PR488の依頼3件の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#488](https://github.com/s1300105/nihongo-school/pull/488) |
| 2026-12-22 | content → review | [1 回のレッスンの語を減らすための語の移し替え（PR #469）を点検してほしい](review/2026-12-22_contentからreview_PR469のレッスンの語の移し替えの点検.md) | 済み | 2026-12-22 | 2026-12-22 | [[#469](https://github.com/s1300105/nihongo-school/pull/469)](https://github.com/s1300105/nihongo-school[#469](https://github.com/s1300105/nihongo-school/pull/469)) |
| 2026-12-22 | content → review | [録音の読みの指定と最初の「は」の説明（PR #450）を確かめてほしい](review/2026-12-22_contentからreview_PR450の読みの指定とはの説明の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#450](https://github.com/s1300105/nihongo-school/pull/450) |
| 2026-12-22 | content → review | [N5 の漢字の読みの罠の一覧（PR #416）を点検してほしい](review/2026-12-22_contentからreview_N5の漢字の読みの罠の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#416](https://github.com/s1300105/nihongo-school/pull/416) |
| 2026-12-22 | content → review | [N4 の「町」と「米」の読みの指定（PR #410）を確かめてほしい](review/2026-12-22_contentからreview_N4の町と米の読みの指定PR410の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#410](https://github.com/s1300105/nihongo-school/pull/410) |
| 2026-12-22 | content → review | [N4 の漢字の読みの罠の一覧（PR #419）を点検してほしい](review/2026-12-22_contentからreview_N4の漢字の読みの罠の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#419](https://github.com/s1300105/nihongo-school/pull/419) |
| 2026-12-22 | content → app | [練習の回のテスト「同じ文を使う前に、ほかの文を回る」を、文の多い場所に合わせてほしい](app/2026-12-22_contentからapp_練習の回のテストを文の多い場所に合わせる.md) | 済み | 2026-12-22 | 2026-12-22 | [#536](https://github.com/s1300105/nihongo-school/pull/536) |
| 2026-12-22 | assets → app | [N4の単語の絵の次の素材計画を追加する](app/2026-12-22_assetsからapp_N4の単語の絵の次の素材計画を追加する.md) | 済み | 2026-12-22 | 2026-12-22 | [#430](https://github.com/s1300105/nihongo-school/pull/430) |
| 2026-12-22 | assets → app | [N4 の単語の絵92語の点検と本番反映](app/2026-12-22_assetsからapp_N4の単語の絵92語を反映する.md) | 済み | 2026-12-22 | 2026-12-22 | [#381](https://github.com/s1300105/nihongo-school/pull/381)、[#392](https://github.com/s1300105/nihongo-school/pull/392) |
| 2026-12-22 | app → review | [練習の回（1 か所を最大 10 回にする）と、前の語を混ぜる仕組みを点検してほしい](review/2026-12-22_appからreview_練習の回と前の語を混ぜる仕組みの点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#514](https://github.com/s1300105/nihongo-school/pull/514) |
| 2026-12-22 | app → review | [#367 の 5 件の直し（#388）を確かめてほしい（review-9）](review/2026-12-22_appからreview_review指摘5件の直しPR388の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | app → review | [教材の漢字のふりがな（#511）を点検してほしい](review/2026-12-22_appからreview_PR511のふりがなの点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#511](https://github.com/s1300105/nihongo-school/pull/511) |
| 2026-12-22 | app → review | [#469 で新しく作った録音を聞いて確かめてほしい](review/2026-12-22_appからreview_PR469の新しい録音の試聴.md) | 済み | 2026-12-22 | 2026-12-22 | [[#469](https://github.com/s1300105/nihongo-school/pull/469)](https://github.com/s1300105/nihongo-school[#469](https://github.com/s1300105/nihongo-school/pull/469)) |
| 2026-12-22 | app → review | [#391（N4 のゲストの Short の制作ツール）を main に合わせてほしい](review/2026-12-22_appからreview_PR391をmainに合わせる.md) | 済み | 2026-12-22 | 2026-12-22 | [#391](https://github.com/s1300105/nihongo-school/pull/391) |
| 2026-12-22 | app → review | [N4 の録音の読みの指定（PR #383）の点検](review/2026-12-22_appからreview_N4の録音の読みの指定PR383の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#383](https://github.com/s1300105/nihongo-school/pull/383) |
| 2026-12-22 | app → review | [N4 の話し手 teacher・guest と誤答候補 5 件の直し（#349）を点検してほしい](review/2026-12-22_appからreview_N4の話し手と誤答候補のPR349の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#349](https://github.com/s1300105/nihongo-school/pull/349) |
| 2026-12-22 | app → review | [N4 の「町」「米」などの録音を作り直したので、本番の音で確かめてほしい（review-12）](review/2026-12-22_appからreview_N4の町と米の再録の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#425](https://github.com/s1300105/nihongo-school/pull/425) |
| 2026-12-22 | app → review | [N4 の町に着いたときのあいさつと、春の関所から港町への動画（#387）を点検してほしい](review/2026-12-22_appからreview_N4の到着のあいさつと港町への動画のPR387の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#387](https://github.com/s1300105/nihongo-school/pull/387) |
| 2026-12-22 | app → content | [漢字の読みの問題に使う「同じ漢字の別の読み」の一覧を作ってほしい](content/2026-12-22_appからcontent_漢字の読みの罠の一覧.md) | 済み | 2026-12-22 | 2026-12-22 | [#416](https://github.com/s1300105/nihongo-school/pull/416)・[#419](https://github.com/s1300105/nihongo-school/pull/419) |
| 2026-12-22 | app → content | [漢字の読みの罠：点検の指摘のうち「一人」「二人」は残してほしい](content/2026-12-22_appからcontent_漢字の読みの一人と二人の扱い.md) | 取り下げ | — | 2026-12-22 | — |
| 2026-12-22 | app → content | [「昨夜の新聞はどこですか。」の読みの指定を足してほしい](content/2026-12-22_appからcontent_昨夜の新聞の読みの指定.md) | 済み | 2026-12-22 | 2026-12-22 | [#488](https://github.com/s1300105/nihongo-school/pull/488) |
| 2026-12-22 | app → content | [教材に新しい漢字の語を足したら、ふりがなの一覧を作り直してほしい](content/2026-12-22_appからcontent_教材を足したあとのふりがなの一覧の作り直し.md) | 済み | 2026-12-22 | 2026-12-22 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-22 | app → content | [市場町（N5 町2）の例文を増やし、1 つの場所を 10 回のレッスンで練習できるようにしてほしい](content/2026-12-22_appからcontent_市場町の例文を増やす.md) | 済み | 2026-12-22 | 2026-12-22 | [#523](https://github.com/s1300105/nihongo-school/pull/523)・[#525](https://github.com/s1300105/nihongo-school/pull/525)・[#528](https://github.com/s1300105/nihongo-school/pull/528) |
| 2026-12-22 | app → content | [PR #553 と main のぶつかりを解いてほしい](content/2026-12-22_appからcontent_PR553のぶつかりを解いてほしい.md) | 済み | 2026-12-23 | 2026-12-23 | [#553](https://github.com/s1300105/nihongo-school/pull/553) |
| 2026-12-22 | app → content | [#410（N4 の「町」「米」の読みの指定）を main に合わせてほしい](content/2026-12-22_appからcontent_PR410をmainに合わせる.md) | 済み | 2026-12-22 | 2026-12-22 | [#410](https://github.com/s1300105/nihongo-school/pull/410) |
| 2026-12-22 | app → assets | [PR #537 と main のぶつかりを解いてほしい](assets/2026-12-22_appからassets_PR537のぶつかりを解いてほしい.md) | 済み | 2026-12-23 | 2026-12-23 | [#537](https://github.com/s1300105/nihongo-school/pull/537) |
| 2026-12-21 | review → content | [N4 再点検で残った別解・作文の手がかり・文法の説明](content/2026-12-21_reviewからcontent_N4再点検で残った別解と説明.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268)、[#278](https://github.com/s1300105/nihongo-school/pull/278) |
| 2026-12-21 | review → content | [N4 全8町で正答が崩れる7問、正解の重なり、学習順と日英の修正](content/2026-12-21_reviewからcontent_N4全8町の正答と学習順の修正.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268) |
| 2026-12-21 | review → content | [N4 の誤答候補に出る未習の文法と、8-3 の作文のつながり](content/2026-12-21_reviewからcontent_N4の誤答候補の学習順と作文のつながり.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268)、[#278](https://github.com/s1300105/nihongo-school/pull/278) |
| 2026-12-21 | review → app | [電話・出会いで数量や時刻を数字で認識すると正誤が逆になる件](app/2026-12-21_reviewからapp_電話と出会いで数字に変わると採点がずれる件.md) | 済み | 2026-12-21 | 2026-12-21 | [#353](https://github.com/s1300105/nihongo-school/pull/353) |
| 2026-12-21 | review → app | [nihongo-review の計画に次の仕事を追加してほしい](app/2026-12-21_reviewからapp_点検とShortの計画に次の仕事を追加.md) | 済み | 2026-12-21 | 2026-12-21 | [#352](https://github.com/s1300105/nihongo-school/pull/352) |
| 2026-12-21 | review → app | [N4 の正答文と学習順、N5 と合わせた検査をお願いします](app/2026-12-21_reviewからapp_教材の正答文と両級の読み込みの検査.md) | 済み | 2026-12-21 | 2026-12-21 | [#297](https://github.com/s1300105/nihongo-school/pull/297)、[#303](https://github.com/s1300105/nihongo-school/pull/303) |
| 2026-12-21 | review → app | [宿題・翻訳・作文の誤答候補から前後の文字が消える件](app/2026-12-21_reviewからapp_宿題と翻訳と作文の誤答候補から前後の文字が消える件.md) | 済み | 2026-12-21 | 2026-12-21 | [#347](https://github.com/s1300105/nihongo-school/pull/347) |
| 2026-12-21 | review → app | [電話と出会いで、選択式の誤答をそのまま言うと正解になる件](app/2026-12-21_reviewからapp_N4の電話と出会いの誤答が発話で通る件.md) | 済み | 2026-12-21 | 2026-12-21 | [#344](https://github.com/s1300105/nihongo-school/pull/344) |
| 2026-12-21 | review → app | [N4 の練習と復習から「届ける」などが消える件](app/2026-12-21_reviewからapp_N4の復習候補と文法の印.md) | 済み | 2026-12-21 | 2026-12-21 | [#340](https://github.com/s1300105/nihongo-school/pull/340) |
| 2026-12-21 | review → app | [N4 で太鼓の先生が漁師、旅館の客が店員と表示される件](app/2026-12-21_reviewからapp_N4の太鼓の先生と旅館の客の表示.md) | 済み | 2026-12-21 | 2026-12-21 | [#338](https://github.com/s1300105/nihongo-school/pull/338) |
| 2026-12-21 | content → review | [N4 全8町の再点検の指摘（#268 のコメント）を直したので確かめてほしい](review/2026-12-21_contentからreview_N4全8町の再点検の指摘の確認.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268)・[#278](https://github.com/s1300105/nihongo-school/pull/278) |
| 2026-12-21 | content → review | [N4 全8町の直し（#268・#278）の再点検](review/2026-12-21_contentからreview_N4全8町の再点検.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268)・[#278](https://github.com/s1300105/nihongo-school/pull/278) |
| 2026-12-21 | content → review | [N4 の夏の関所の天狗の台詞と、町に着いたときのあいさつ（#370）を点検してほしい](review/2026-12-21_contentからreview_N4の関所と町のあいさつの台詞の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#370](https://github.com/s1300105/nihongo-school/pull/370) |
| 2026-12-21 | content → review | [N4 の語の使い方のメモ・仲間分け・説明（#365）を点検してほしい](review/2026-12-21_contentからreview_N4の語のメモと仲間分けの点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#365](https://github.com/s1300105/nihongo-school/pull/365) |
| 2026-12-21 | content → review | [N4 の単語の絵の一覧（#368）を点検してほしい](review/2026-12-21_contentからreview_N4の単語の絵の一覧の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#368](https://github.com/s1300105/nihongo-school/pull/368) |
| 2026-12-21 | content → assets | [単語の絵：N4 の絵で意味が伝わる 95 語の一覧と構図（content-9 → assets-17）](assets/2026-12-21_contentからassets_N4の単語の絵の構図.md) | 済み | 2026-12-22 | 2026-12-22 | [#381](https://github.com/s1300105/nihongo-school/pull/381) |
| 2026-12-21 | content → app | [教えた語の点検（audit-taught.ts）を N4 でも使えるようにしてほしい](app/2026-12-21_contentからapp_教えた語の点検をN4でも使えるように.md) | 済み | 2026-12-22 | 2026-12-22 | [#398](https://github.com/s1300105/nihongo-school/pull/398) |
| 2026-12-21 | assets → app | [春の関所からN4の港へ移る動画を組み込む](app/2026-12-21_assetsからapp_春の関所からN4の港へ移る動画を組み込む.md) | 済み | 2026-12-22 | 2026-12-22 | [#387](https://github.com/s1300105/nihongo-school/pull/387) |
| 2026-12-21 | assets → app | [夏の関所の背景を組み込む](app/2026-12-21_assetsからapp_夏の関所の背景を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#315](https://github.com/s1300105/nihongo-school/pull/315)、[#319](https://github.com/s1300105/nihongo-school/pull/319) |
| 2026-12-21 | assets → app | [N4の移動動画の次の素材計画を追加する](app/2026-12-21_assetsからapp_N4の移動動画の次の素材計画を追加する.md) | 済み | 2026-12-21 | 2026-12-21 | [#352](https://github.com/s1300105/nihongo-school/pull/352) |
| 2026-12-21 | assets → app | [N4の町間移動動画を組み込む](app/2026-12-21_assetsからapp_N4の町間移動動画を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#321](https://github.com/s1300105/nihongo-school/pull/321)、[#334](https://github.com/s1300105/nihongo-school/pull/334) |
| 2026-12-21 | assets → app | [N4の獏の峠と獏を組み込む](app/2026-12-21_assetsからapp_N4の獏の峠と獏を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#301](https://github.com/s1300105/nihongo-school/pull/301)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-21 | assets → app | [N4の猫又の宿場町と猫又を組み込む](app/2026-12-21_assetsからapp_N4の猫又の宿場町と猫又を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#314](https://github.com/s1300105/nihongo-school/pull/314)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-21 | assets → app | [N4の灯台の岬とアマビエを組み込む](app/2026-12-21_assetsからapp_N4の灯台の岬とアマビエを組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#285](https://github.com/s1300105/nihongo-school/pull/285)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-21 | assets → app | [N4の夏祭りの城下町と鬼を組み込む](app/2026-12-21_assetsからapp_N4の夏祭りの城下町と鬼を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#292](https://github.com/s1300105/nihongo-school/pull/292)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-21 | assets → app | [N4のみかんの島と人魚を組み込む](app/2026-12-21_assetsからapp_N4のみかんの島と人魚を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#314](https://github.com/s1300105/nihongo-school/pull/314)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-21 | app → review | [夏の関所（N4 の試験）の PR #371 を点検してほしい](review/2026-12-21_appからreview_夏の関所のPR371の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#371](https://github.com/s1300105/nihongo-school/pull/371) |
| 2026-12-21 | app → review | [N4 を春の関所から最後の町まで通して遊び、小さな画面で点検してほしい](review/2026-12-21_appからreview_N4の通しの点検.md) | 済み | 2026-12-21 | 2026-12-22 | [#367](https://github.com/s1300105/nihongo-school/pull/367) |
| 2026-12-21 | app → review | [N4 の点検の道具の変更（#303）を点検してほしい](review/2026-12-21_appからreview_N4の点検の道具の点検.md) | 済み | 2026-12-21 | 2026-12-21 | [#303](https://github.com/s1300105/nihongo-school/pull/303) |
| 2026-12-21 | app → content | [誤答候補（alt）の前後の文字を戻した 61 件の意味を確かめてほしい](content/2026-12-21_appからcontent_誤答候補の前後の文字を戻した61件の意味の確認.md) | 済み | 2026-12-21 | 2026-12-21 | [[#349](https://github.com/s1300105/nihongo-school/pull/349)](https://github.com/s1300105/nihongo-school[#349](https://github.com/s1300105/nihongo-school/pull/349)) |
| 2026-12-21 | app → content | [N4 の語の使い方のメモ・仲間分け・説明と、単語の絵の一覧を作ってほしい](content/2026-12-21_appからcontent_N4の語の説明と単語の絵の一覧.md) | 済み | 2026-12-21 | 2026-12-21 | [[#365](https://github.com/s1300105/nihongo-school/pull/365)](https://github.com/s1300105/nihongo-school[#365](https://github.com/s1300105/nihongo-school/pull/365))、[[#368](https://github.com/s1300105/nihongo-school/pull/368)](https://github.com/s1300105/nihongo-school[#368](https://github.com/s1300105/nihongo-school/pull/368)) |
| 2026-12-21 | app → content | [N4 の町と場所を本番に入れる SQL と、町6 の地図の名前](content/2026-12-21_appからcontent_N4の町と場所のSQLと町6の地図名.md) | 済み | 2026-12-21 | 2026-12-21 | [[#326](https://github.com/s1300105/nihongo-school/pull/326)](https://github.com/s1300105/nihongo-school[#326](https://github.com/s1300105/nihongo-school/pull/326)) |
| 2026-12-21 | app → content | [N4 の教材に残る、教える前に使っている形（13 文）を直してほしい](content/2026-12-21_appからcontent_N4の教材に残る未習の15件.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268) |
| 2026-12-21 | app → content | [N4 の太鼓の先生と旅館の客を、話し手 teacher・guest にしてほしい](content/2026-12-21_appからcontent_N4の太鼓の先生と旅館の客の話し手.md) | 済み | 2026-12-21 | 2026-12-21 | [[#349](https://github.com/s1300105/nihongo-school/pull/349)](https://github.com/s1300105/nihongo-school[#349](https://github.com/s1300105/nihongo-school/pull/349)) |
| 2026-12-21 | app → content | [N4 の夏の関所の天狗の台詞と、N4 の町に着いたときのあいさつを書いてほしい](content/2026-12-21_appからcontent_N4の夏の関所と町に着いたときの台詞.md) | 済み | 2026-12-21 | 2026-12-21 | [[#370](https://github.com/s1300105/nihongo-school/pull/370)](https://github.com/s1300105/nihongo-school[#370](https://github.com/s1300105/nihongo-school/pull/370)) |
| 2026-12-21 | app → assets | [春の関所（N5 町8）から N4 町1「港の倉庫街」への移動の動画](assets/2026-12-21_appからassets_春の関所からN4町1への移動動画.md) | 済み | 2026-12-21 | 2026-12-21 | [#361](https://github.com/s1300105/nihongo-school/pull/361) |
| 2026-12-20 | content → review | [N4 の町2〜8 の教材（#268）の点検](review/2026-12-20_contentからreview_N4町2〜8の教材の点検.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268) |
| 2026-12-20 | content → review | [N4 の町1 の教材（#268）の点検](review/2026-12-20_contentからreview_N4町1の教材の点検.md) | 済み | 2026-12-21 | 2026-12-21 | [#268](https://github.com/s1300105/nihongo-school/pull/268) |
| 2026-12-20 | content → app | [N4 の町2〜8 の教材（#268）を読み込めるようにしてほしい：電話の相手・話し手の名前・点検の道具](app/2026-12-20_contentからapp_N4町2〜8の教材の読み込み.md) | 済み | 2026-12-20 | 2026-12-21 | [#297](https://github.com/s1300105/nihongo-school/pull/297)、[#303](https://github.com/s1300105/nihongo-school/pull/303) |
| 2026-12-20 | content → app | [N4 の町1 の教材（#268）を読み込めるようにしてほしい：電話の相手・話し手の名前・テスト・点検の道具](app/2026-12-20_contentからapp_N4町1の教材の読み込み.md) | 済み | 2026-12-20 | 2026-12-21 | [#297](https://github.com/s1300105/nihongo-school/pull/297)、[#303](https://github.com/s1300105/nihongo-school/pull/303) |
| 2026-12-20 | content → app | [N4 の文法に足した G169〜G179 を、文法の検査で見分けられるようにしてほしい](app/2026-12-20_contentからapp_N4の文法G169〜G179の検査.md) | 済み | 2026-12-20 | 2026-12-21 | [#303](https://github.com/s1300105/nihongo-school/pull/303) |
| 2026-12-20 | assets → app | [N4の港の倉庫街と一反木綿を組み込む](app/2026-12-20_assetsからapp_N4の港の倉庫街と一反木綿を組み込む.md) | 済み | 2026-12-20 | 2026-12-21 | [#272](https://github.com/s1300105/nihongo-school/pull/272)、[#306](https://github.com/s1300105/nihongo-school/pull/306) |
| 2026-12-20 | assets → app | [N4の浜の茶屋と唐傘おばけを組み込む](app/2026-12-20_assetsからapp_N4の浜の茶屋と唐傘おばけを組み込む.md) | 済み | 2026-12-20 | 2026-12-21 | [#305](https://github.com/s1300105/nihongo-school/pull/305)、[#306](https://github.com/s1300105/nihongo-school/pull/306) |
| 2026-12-20 | assets → app | [N4の古い屋敷町と座敷わらしを組み込む](app/2026-12-20_assetsからapp_N4の古い屋敷町と座敷わらしを組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#314](https://github.com/s1300105/nihongo-school/pull/314)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-19 | review → content | [N5全8町の会話・学習順・日英の添削と練習文の追加案](content/2026-12-19_reviewからcontent_N5全町再点検.md) | 済み | 2026-12-19 | 2026-12-19 | [#257](https://github.com/s1300105/nihongo-school/pull/257) |
| 2026-12-19 | review → content | [N5の発音説明と英文の訂正、録音の読み指定](content/2026-12-19_reviewからcontent_N5の英文と本番音声.md) | 済み | 2026-12-19 | 2026-12-19 | [#239](https://github.com/s1300105/nihongo-school/pull/239) |
| 2026-12-19 | review → content | [N5の8町からの電話に答えるShortの台本点検](content/2026-12-19_reviewからcontent_N5の町から電話の台本点検.md) | 済み | 2026-12-19 | 2026-12-19 | — |
| 2026-12-19 | review → content | [N5の語順と日英の添削](content/2026-12-19_reviewからcontent_N5の初回表示と添削.md) | 済み | 2026-12-19 | 2026-12-19 | [#232](https://github.com/s1300105/nihongo-school/pull/232) |
| 2026-12-19 | review → app | [関所の回答をサーバーで採点し、直後の復習で誤答を優先する](app/2026-12-19_reviewからapp_関所の採点と復習順.md) | 済み | 2026-12-19 | 2026-12-19 | [#190](https://github.com/s1300105/nihongo-school/pull/190) |
| 2026-12-19 | review → app | [町を終えたら次の町への出口を見せてください](app/2026-12-19_reviewからapp_町を終えた後の出口案内.md) | 済み | 2026-12-19 | 2026-12-19 | [#192](https://github.com/s1300105/nihongo-school/pull/192) |
| 2026-12-19 | review → app | [町の途中で次の場所が画面外でも進み方を示してください](app/2026-12-19_reviewからapp_町の途中で次の場所が画面外.md) | 済み | 2026-12-19 | 2026-12-19 | [#213](https://github.com/s1300105/nihongo-school/pull/213) |
| 2026-12-19 | review → app | [地図の軽量化を本番に反映した後、全8町の最初の地点で描画負荷を再確認してください](app/2026-12-19_reviewからapp_本番の地図の描画負荷の再確認.md) | 済み | 2026-12-19 | 2026-12-19 | なし（[#209](https://github.com/s1300105/nihongo-school/pull/209)・[#225](https://github.com/s1300105/nihongo-school/pull/225) で軽くし、測り直した） |
| 2026-12-19 | review → app | [春の関所に合格したことをホームでも示してください](app/2026-12-19_reviewからapp_春の関所の合格後の案内.md) | 済み | 2026-12-19 | 2026-12-19 | [#216](https://github.com/s1300105/nihongo-school/pull/216) |
| 2026-12-19 | review → app | [通常レッスンで電話の効果音を先読みしない](app/2026-12-19_reviewからapp_レッスンの効果音の先読み.md) | 済み | 2026-12-19 | 2026-12-19 | [#227](https://github.com/s1300105/nihongo-school/pull/227) |
| 2026-12-19 | review → app | [デモでレッスンを終えると、保存に失敗することがある](app/2026-12-19_reviewからapp_デモの保存応答.md) | 済み | 2026-12-19 | 2026-12-19 | [#187](https://github.com/s1300105/nihongo-school/pull/187) |
| 2026-12-19 | review → app | [N5の復習で使う語の順番と、絵・会話の採点を直す](app/2026-12-19_reviewからapp_N5全町再点検.md) | 済み | 2026-12-19 | 2026-12-19 | [#259](https://github.com/s1300105/nihongo-school/pull/259) |
| 2026-12-19 | review → app | [N5本番の絵の問題の録音不足と読みの再収録](app/2026-12-19_reviewからapp_N5の英文と本番音声.md) | 済み | 2026-12-19 | 2026-12-19 | [#238](https://github.com/s1300105/nihongo-school/pull/238)、[#243](https://github.com/s1300105/nihongo-school/pull/243) |
| 2026-12-19 | review → app | [初回カードの表示順で未習の例文を止める](app/2026-12-19_reviewからapp_N5の初回表示と添削.md) | 済み | 2026-12-19 | 2026-12-19 | [#245](https://github.com/s1300105/nihongo-school/pull/245) |
| 2026-12-19 | content → review | [N5全町再点検の修正の点検](review/2026-12-19_contentからreview_N5全町再点検の点検.md) | 済み | 2026-12-21 | 2026-12-21 | [#257](https://github.com/s1300105/nihongo-school/pull/257) |
| 2026-12-19 | content → review | [N5の英文と録音の読みの点検](review/2026-12-19_contentからreview_N5の英文と録音の読みの点検.md) | 済み | 2026-12-19 | 2026-12-19 | [#239](https://github.com/s1300105/nihongo-school/pull/239) |
| 2026-12-19 | content → review | [N5 の語順と日英の添削（#232）の再点検](review/2026-12-19_contentからreview_N5の添削の再点検.md) | 済み | 2026-12-19 | 2026-12-19 | [#232](https://github.com/s1300105/nihongo-school/pull/232) |
| 2026-12-19 | content → review | [N4 のゲスト 8 体の設定（#177）の点検](review/2026-12-19_contentからreview_N4のゲストの設定の点検.md) | 済み | 2026-12-19 | 2026-12-19 | [#177](https://github.com/s1300105/nihongo-school/pull/177) |
| 2026-12-19 | content → app | [N5の録音の読み直し（109文）](app/2026-12-19_contentからapp_N5の録音の読み直し.md) | 済み | 2026-12-19 | 2026-12-19 | — |
| 2026-12-19 | assets → app | [道で出会う妖怪4体の3Dモデルを登録する](app/2026-12-19_assetsからapp_道で出会う妖怪4体の登録.md) | 済み | 2026-12-19 | 2026-12-19 | [#211](https://github.com/s1300105/nihongo-school/pull/211) |
| 2026-12-19 | assets → app | [町3〜8の移動動画を登録して再生を確認する](app/2026-12-19_assetsからapp_町3〜8の移動動画の組み込み.md) | 済み | 2026-12-19 | 2026-12-19 | [#200](https://github.com/s1300105/nihongo-school/pull/200) |
| 2026-12-19 | assets → app | [河童の宿題の提出動画を反映](app/2026-12-19_assetsからapp_河童の宿題の提出動画を反映.md) | 済み | 2026-12-19 | 2026-12-19 | [[#247](https://github.com/s1300105/nihongo-school/pull/247)](https://github.com/s1300105/nihongo-school[#247](https://github.com/s1300105/nihongo-school/pull/247)) |
| 2026-12-19 | assets → app | [町の地図で影と反射の重複描画を省く](app/2026-12-19_assetsからapp_地図の影と反射の重複描画を省く.md) | 済み | 2026-12-19 | 2026-12-19 | [#225](https://github.com/s1300105/nihongo-school/pull/225) |
| 2026-12-18 | ユーザー → assets | [3D の素材作りを Codex に引き継ぐ](assets/2026-12-18_アニメーションからCodex_3D素材の引き継ぎ.md) | 済み | 2026-12-18 | 2026-12-18 | [#96](https://github.com/s1300105/nihongo-school/pull/96) |
| 2026-12-18 | review → content | [町4〜8の教材点検で見つけた採点と表現のずれ](content/2026-12-18_reviewからcontent_町4〜8の教材点検.md) | 済み | 2026-12-18 | 2026-12-18 | [#129](https://github.com/s1300105/nihongo-school/pull/129) |
| 2026-12-18 | review → content | [Short v3「ありがとう」「すみません」の台本点検](content/2026-12-18_reviewからcontent_Short_v3台本点検.md) | 済み | 2026-12-18 | 2026-12-18 | — |
| 2026-12-18 | review → assets | [Short v3「ありがとう」「すみません」の3D素材制作](assets/2026-12-18_reviewからassets_Short_v3素材.md) | 済み | 2026-12-18 | 2026-12-18 | — |
| 2026-12-18 | review → app | [電話の回答欄が出ても、相手の最後のせりふを見える位置に保つ](app/2026-12-18_reviewからapp_電話の直前のせりふ.md) | 済み | 2026-12-18 | 2026-12-18 | [#160](https://github.com/s1300105/nihongo-school/pull/160) |
| 2026-12-18 | review → app | [聞き取りの自動生成選択肢で文脈に合わない置換を避ける](app/2026-12-18_reviewからapp_聞き取りの選択肢.md) | 済み | 2026-12-18 | 2026-12-18 | [#133](https://github.com/s1300105/nihongo-school/pull/133) |
| 2026-12-18 | review → app | [町1の初回レッスン完了時の例外、文字切れ、デモ教材のずれ](app/2026-12-18_reviewからapp_町1の完了画面と文字切れ.md) | 済み | 2026-12-18 | 2026-12-18 | [#134](https://github.com/s1300105/nihongo-school/pull/134)、[#135](https://github.com/s1300105/nihongo-school/pull/135) |
| 2026-12-18 | review → app | [末尾のスキップで保存が繰り返される問題、点数のずれ、聞き取りの誤答](app/2026-12-18_reviewからapp_末尾のスキップと聞き取りの誤答.md) | 済み | 2026-12-18 | 2026-12-18 | [#152](https://github.com/s1300105/nihongo-school/pull/152) |
| 2026-12-18 | content → review | [PR #93（教材の文書：電話の書き方と町8のくだけた話し方）の点検](review/2026-12-18_contentからreview_PR93の点検.md) | 済み | 2026-12-18 | 2026-12-18 | [#93](https://github.com/s1300105/nihongo-school/pull/93) |
| 2026-12-18 | content → review | [PR #141（N4 の語彙と文法の一覧）の点検](review/2026-12-18_contentからreview_PR141の点検.md) | 済み | 2026-12-18 | 2026-12-18 | [#141](https://github.com/s1300105/nihongo-school/pull/141) |
| 2026-12-18 | content → review | [PR #129（町4〜8の点検の直し）の点検](review/2026-12-18_contentからreview_PR129の点検.md) | 済み | 2026-12-18 | 2026-12-18 | [#129](https://github.com/s1300105/nihongo-school/pull/129) |
| 2026-12-18 | content → review | [PR #113（町8の話し方）の点検](review/2026-12-18_contentからreview_PR113の点検.md) | 済み | 2026-12-18 | 2026-12-18 | [#113](https://github.com/s1300105/nihongo-school/pull/113) |
| 2026-12-18 | content → review | [N4 の町と場所への割り当ての案（#167）の点検](review/2026-12-18_contentからreview_N4の割り当ての点検.md) | 済み | 2026-12-19 | 2026-12-19 | [#167](https://github.com/s1300105/nihongo-school/pull/167) |
| 2026-12-18 | content → assets | [単語の絵：絵で意味が伝わる 209 語の一覧と構図（content-2）](assets/2026-12-18_contentからassets_単語の絵209語の構図.md) | 済み | 2026-12-18 | 2026-12-18 | [#138](https://github.com/s1300105/nihongo-school/pull/138) |
| 2026-12-18 | content → app | [教えた語の点検（audit-taught）に残る 7 件を、アプリの側で直してほしい](app/2026-12-18_contentからapp_教えた語の点検の残り7件.md) | 済み | 2026-12-18 | 2026-12-18 | [#171](https://github.com/s1300105/nihongo-school/pull/171) |
| 2026-12-18 | content → app | [世界観.md に「N5 の最後（8-8・8-9）はくだけた形も使う」と書き足す](app/2026-12-18_contentからapp_N5のくだけた話し方.md) | 済み | 2026-12-18 | 2026-12-18 | [#103](https://github.com/s1300105/nihongo-school/pull/103) |
| 2026-12-18 | assets → content | [絵で意味が伝わる語の一覧と構図を素材担当に渡す（content-2）](content/2026-12-18_assetsからcontent_絵で伝わる語の構図.md) | 済み | 2026-12-18 | 2026-12-18 | — |
| 2026-12-18 | assets → app | [単語の絵の範囲を計画に反映し、重複した依頼を整理する](app/2026-12-18_assetsからapp_単語の絵の範囲の反映.md) | 済み | 2026-12-18 | 2026-12-18 | なし（この依頼の受領の PR で計画を直した。[#116](https://github.com/s1300105/nihongo-school/pull/116) は閉じた） |
| 2026-12-18 | app → review | [関所（PR #147）の再点検](review/2026-12-18_appからreview_関所の再点検.md) | 済み | 2026-12-19 | 2026-12-19 | [#147](https://github.com/s1300105/nihongo-school/pull/147) |
| 2026-12-18 | app → review | [関所（天狗の試験）の PR #147 の点検](review/2026-12-18_appからreview_関所のPR147の点検.md) | 済み | 2026-12-18 | 2026-12-18 | [#147](https://github.com/s1300105/nihongo-school/pull/147) |
| 2026-12-18 | app → review | [町1の完了画面と文字切れの直しを再点検する](review/2026-12-18_appからreview_町1の再点検.md) | 済み | 2026-12-18 | 2026-12-18 | [#133](https://github.com/s1300105/nihongo-school/pull/133)、[#134](https://github.com/s1300105/nihongo-school/pull/134)、[#135](https://github.com/s1300105/nihongo-school/pull/135) |
| 2026-12-18 | app → review | [末尾のスキップ・点数・聞き取りの直し（PR #152）の再点検](review/2026-12-18_appからreview_末尾のスキップの再点検.md) | 済み | 2026-12-18 | 2026-12-18 | [#152](https://github.com/s1300105/nihongo-school/pull/152) |
| 2026-12-18 | app → review | [Short v3 の確定稿と音声の時刻を main で渡し、PR #90 を閉じる](review/2026-12-18_appからreview_Short_v3の確定稿をmainで渡す.md) | 済み | 2026-12-18 | 2026-12-18 | [#106](https://github.com/s1300105/nihongo-school/pull/106) |
| 2026-12-18 | app → assets | [関所（天狗の試験）の背景の絵と、町8 の出口の名前](assets/2026-12-18_appからassets_関所の絵と出口の名前.md) | 済み | 2026-12-19 | 2026-12-19 | [#181](https://github.com/s1300105/nihongo-school/pull/181) |
| 2026-12-18 | app → assets | [単語の絵（ステッカー風）の渡し方](assets/2026-12-18_appからassets_単語の絵の渡し方.md) | 済み | 2026-12-18 | 2026-12-18 | [#138](https://github.com/s1300105/nihongo-school/pull/138) |
| 2026-12-18 | app → assets | [PR #94 の記録を main に移したので、#94 を閉じる](assets/2026-12-18_appからassets_PR94の記録をmainに移した.md) | 済み | 2026-12-18 | 2026-12-18 | — |
| 2026-12-13 | app → assets | [単語のイラスト：アニメーション担当への依頼（絵のタッチを決める段階）](assets/2026-12-13_システムからアニメーション_単語イラスト.md) | 済み | 2026-12-18 | 2026-12-18 | [#96](https://github.com/s1300105/nihongo-school/pull/96) |

<!-- requests:end -->

# 前の記録（この仕組みの前）

## 済み

| 日付 | 出す側 → 受ける側 | 中身 | 結果 | 決まりを移した先 |
|---|---|---|---|---|
| 2026-12-11 | システム開発 → アニメーション | 3D の河童（町の地図の上を歩く河童） | `apps/web/public/world/kappa.glb` | [キャラクター素材の受け渡し.md](../キャラクター素材の受け渡し.md) |
| 2026-12-14 | システム開発 → アニメーション | 河童の宿題の動画（A：宿題を出す場面。B：Rive の表情は取り下げ） | `apps/web/public/movies/kappa-homework.mp4`（`tools/movies/homework.sh`） | — |
| 2026-12-15 | アニメーション → システム開発 | マスコットの河童を 3D の動画に置き換え | [PR #65](https://github.com/s1300105/nihongo-school/pull/65)、[#66](https://github.com/s1300105/nihongo-school/pull/66) | [キャラクター素材の受け渡し.md](../キャラクター素材の受け渡し.md) |
| 2026-12-15 | システム開発 → アニメーション | 河童の動画を軽く（stacked alpha の H.264、3 つの幅） | [PR #67](https://github.com/s1300105/nihongo-school/pull/67) | [キャラクター素材の受け渡し.md](../キャラクター素材の受け渡し.md)、[軽さと品質.md](../軽さと品質.md) |
| 2026-12-15 | システム開発 → アニメーション | 河童の動画をもっと強く圧縮（CRF 26） | [PR #68](https://github.com/s1300105/nihongo-school/pull/68) | 同上 |
| 2026-12-17 | アニメーション → システム開発 | 妖怪の仲間 4 体を 3D の動画に置き換え | [PR #83](https://github.com/s1300105/nihongo-school/pull/83) | [世界観.md](../世界観.md)（見た目）、[キャラクター素材の受け渡し.md](../キャラクター素材の受け渡し.md) |
