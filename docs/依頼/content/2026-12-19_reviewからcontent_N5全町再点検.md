# N5全8町の会話・学習順・日英の添削と練習文の追加案

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-19 |
| 受けた日 | 2026-12-19 |
| 済んだ日 | 2026-12-19 |
| PR | #257 |

2026-12-19、main `04d210a` の全72か所。以下の場所のファイルは `content/syllabus/n5/places/`、解説は `content/syllabus/n5/` からの行番号です。教材の変更をお願いします。出題の仕組みは [nihongo-app への依頼](../app/2026-12-19_reviewからapp_N5全町再点検.md) に分けました。

## 1. 最優先　教えたい答えと実際の正答を合わせる

| ファイルと行 | 起きること | 修正案 |
|---|---|---|
| 6-3.json 55–58、64、69 | 兄の呼び方を直す場面。「はい、私のお兄さんがひとりいます。」を生徒役の正解として選ばせ、さらに音読させます。同じ場所の宿題では「私のお兄さん」を誤りとして直します。初回 L3 を12条件で生成し、7条件で選択問題の正解、全12条件で音読の見本になりました。 | 生徒「はい、います。」→ きつね「お兄さんと妹さんですか。」→ 生徒「はい、兄がひとりと妹がひとりいます。」→ きつね「そうです。『私の兄』です。『私のお兄さん』じゃないですよ。」。誤用は先生の引用に限定し、設問を “Which word does Kitsune say to use for your own older brother?”、選択肢を「兄／お兄さん／弟」に。1人ずつ、両親は国にいる設定は維持します。 |
| 8-1.json 59–68、8-3.json 108、8-7.json 78 | 「山の上に住んでいます」「At the top of the mountain」を正解にすると、天狗の家に着いた時点で頂上です。家から頂上まではあと500 m、頂上到着は翌朝8時半です（[教材の書き方 109–113行](../../教材の書き方.md#L109-L113)）。 | 8-1 は「てんぐさんはこの山に住んでいますよ。」と “Tengu lives on this mountain.”、正答は “On the mountain”。8-3 の電話は「四時ごろ、私の家で会いましょう。」と “Let's meet at my house around 4:00.”。翌日の「上」は残します。 |
| 6-7.json 42、60–61、69 | “What does Kappa say about the calls?” の正解が “They're his friends”。音そのものが友達だと読めます。 | “What's making that sound?” → “They make a lot of noise on rainy days. They're my friends.”。設問を “Who does Kappa say is making those sounds?”、正答 “His friends”、誤答 “The boatman's children” と “The people at the party” に。未習の動物名は出しません。 |
| 6-9.json 109–110、8-3.json 106–107、8-9.json 119–120 | 電話で頼んだ内容の一部を言わずに正解になります。日付の復唱に対する「はい、行きます。」、味の感想に対する「はい、食べました。」、楽しかったかに対する「買い物をしたり、祭りを見たりしました。」です。 | 6-9 は「七月七日ですか。はい、行きます。」、8-3 は「はい。おいしかったです。」、8-9 は「買い物をしたり、祭りを見たりしました。楽しかったです。」を別解の例に。主回答は維持し、日付・感想の欠けた別解を外してください。 |

## 2. 優先　習った形で読める順にする

- 4-1.json 34、84。3-9 までの「前」は位置の説明（word-notes.json 230）。「朝ご飯の前に」のような時間の用法を名詞と組み合わせて説明するのは 7-8.json 12 の G62 です。4-1 は「朝、野菜を洗います。」／“I wash the vegetables in the morning.”、作文84行は「朝、コップを洗います。」／“I wash the cups in the morning.” です。
- 8-6.json 57、61。「雨が降ってきました」は変化の始まりを表す「〜てくる」です。動作をつなぐ G50 だけでは “It's started to rain.” になる理由が分かりません。「雨が降っています。傘が要りますね。」／“It's raining. We need umbrellas, don't we?” なら既習の G52 で読めます。開始を残す場合は先に使い方を説明してください。
- [教材の書き方 189行](../../教材の書き方.md#L189) に沿って、説明で先の語を使う例も下表のように整理してください。解説の先取りと、正答を求める問題の先取りは分けています。関連語のリンクは集計に含めていません。

| word-notes.json の行 | 先に出ている形 | 最初に見せる説明の案 |
|---|---|---|
| 97、109 | 1-1 の「こんばんは」は1-3。「さようなら」の “じゃあね (later)” は N5 の場所データにこの形の練習がありません。 | “Hello during the day. The last は is pronounced wa.” ／ “Goodbye. It can sound formal or suggest a long separation.” |
| 114、115、123、137 | 「お国はどこですか」の「どこ」は2-7、生徒は4-2、どういたしましては1-9、どなたは8-9。 | “Country. You can add a polite prefix when asking about someone's country.” ／ “Student, especially at a college or university.” ／ “A polite way to say thank you.” ／ “Who. 誰の means whose.” |
| 6、8 | 2-1 の店員は2-9。パンを数える一つと〜個は2-3、〜枚は2-8。 | “A shop or restaurant. Read みせ on its own.” ／ “Bread. The counter depends on whether you mean a roll, a loaf or a slice.” |
| 552、680 | 7-2 の「風邪」は7-4。8-7 の「あの方はどなたですか」は8-9。 | 「引く」は押す・引くの例に絞り、風邪の用法を7-4に移します。「方」の例は「この方は先生です。」／“This person is a teacher.” に。 |

## 3. 優先　作文で直す根拠を題か本文に置く

[教材の書き方 169–170行](../../教材の書き方.md#L169-L170) に沿い、単にありそうな話や、解説で初めて分かる条件を採点の根拠にしないようにします。正解の形は維持できます。

| ファイルと行 | 今の手掛かりの弱点 | 差し替え案 |
|---|---|---|
| 7-1.json 87–92 | 1個100円で「三人のせっけんを買いました。」では何個買ったか決まりません。 | 「せっけんを三つ買いました。」／“I bought three bars of soap.” なら300円が決まります。 |
| 8-3.json 88–92 | 「いつか乗りたい」から「今までに乗ったことがない」とは言えません。 | 題を “My friend has flown three times. I've never flown.” に。理由も「題に never とあるので、乗ったことがありません」にします。 |
| 8-2.json 92–96 | 昼食を過去で語ったあと、これからの予定を「一時に、神社に行きます。」と続けることもできます。 | 題を “What we did after lunch at the rest hut” に。過去の出来事をまとめる作文だと分かります。 |
| 8-6.json 85–89 | 30分降ったあとに晴れたか曇ったかは、降った時間だけでは決まりません。 | 題を “Rain at two, sunshine at half past two” にするか、最後に「空が青くなりました。」を加えて理由も合わせます。 |
| 5-7.json 92–96 | 五問中「三つはわかりました。」では残り二問の理解を明示していません。「は」だけに限定の意味を負わせています。 | 題を “Kappa understood only three of the five questions” に。まだ習っていない「だけ」を日本語に足さずに済みます。 |
| 4-7.json 96–100 | 図書館に行っただけで雑誌を買わなかったと断定しにくく、「も」の受け先も初心者には難所です。 | 題を “Reading a book and a magazine at the library” に。題と「本を読みました」の両方から「読みました」が選べます。 |

## 4. 日英の表現と場面のつながり

| ファイルと行 | 気になる点 | 修正案 |
|---|---|---|
| 1-4.json 50–56 | 1-1.json 32 で河童、1-2.json 44–46 できつねと初対面なのに、両者とまた「はじめまして」と言います。 | 自己紹介の練習なら “Practise introducing yourselves again.” と場面を明示。旅の続きなら河童「こんにちは。学生ですか。」、生徒「はい、学生です。」、先生との挨拶は「こんにちは、先生。よろしくおねがいします。」にします。 |
| 1-9.json 59–66 | 音だけで聞く設問 “Who do you thank as you leave?” で、きつねの名は英訳の括弧内だけです。 | “What do you say to your teacher as you leave?”、正答 “Thank you very much.”、誤答 “Welcome.” “Good night.”。teacher と Kitsune の対応を覚えていなくても聞いて答えられます。 |
| 2-9.json 45–46、85、111 | 「八百屋は野菜を売ります／果物も売ります」は店の品ぞろえ。[書き方 129行](../../教材の書き方.md#L129) では、て形の前は店の種類を言います。 | 売る・もを練習する箇所なら「この野菜を売ります。」「この果物も売ります。」／“I'll sell these vegetables.” “I'll sell this fruit too.” に。宿題、翻訳、理由もそろえます。「八百屋」の練習が2文減るので「八百屋のりんごを買います。」「あれはたぬきさんの八百屋です。」なども残してください。 |
| 2-5.json 110、3-1.json 65 | 市場では河童が狸に魚を注文します。次の町で “Tanuki doesn't sell fish.” と普段の商売を打ち消します。 | 売らない品を限定し「たぬきさんはこの財布を売りません。」／“Tanuki won't sell this wallet.” にすれば否定形を保てます。 |
| 3-3.json 6、34–35、39、50、56、63、69–70、74、82、102 | “How many minutes does it take to the town?” は行く動作が抜け、英語として不自然です。 | “How many minutes does it take to get to town?”、答え “It takes 30 minutes to get to town.”、聞き取り設問 “How long is the train ride to town?”。駅なら “It doesn't take long to get to the station.”。電車が主語の文は “The train ride to town takes 30 minutes.” に。 |
| 3-7.json 55、3-8.json 98、4-6.json 70、4-9.json 85、8-6.json 31 | 同じ所要時間の表現です。 | “It takes five minutes to get to the other side of the bridge.” ／ “It took 30 minutes to get to town.” ／ “How long does it take to get to the sea by train?” ／ “It takes an hour to get to town.” ／ “It takes about two hours to get to Tengu's house.” |
| 3-4.json 62–63、68 | “What time will they go on Thursday?” の they に、8時半に来る狸も含むように読めます。 | “What time does Kappa say you'll leave on Thursday?”。11時に行く二人と8時半に来る狸を区別できます。 |
| 4-2.json 68–69、78 | “From what time to what time is work?” と “From what time does the tea company work?”。会社の営業時間ときつね先生の勤務時間が別です。 | 会話は “What are your work hours?”、設問は “What time does the tea company open?”。会社は8時から17時、先生は正午までです。 |
| 5-8.json 67、73 | 花火を見る場所を動く理由 “Where they are is low” が直訳調です。 | “They're on low ground.”。この場面で言っていない「見えない」までは補いません。 |
| 7-3.json 65–66、72 | “What hurts the friend?” は痛みを引き起こす物を尋ねる表現で、選択肢は体の部位です。 | “Which part of your friend's body hurts?”。正答 “Their head” を維持します。 |
| 7-4.json 55、69、75 | 「今日、もう一度お風呂に入らないでください」は「もう一度」と否定の関係がつかみにくく、友人が一度入ったことも会話では確認できません。 | 「今日の夜はお風呂に入らないでくださいね。」／“Please don't take a bath tonight, OK?”。設問は “What shouldn't your friend do tonight?”、正答 “Take a bath”。「今晩」は7-9、「もう」は8-5なので使いません。 |

## 5. 例文があと一つ必要な91語を補う案

[教材の書き方 176–177行](../../教材の書き方.md#L176-L177) の「例文のほかに」を文字どおりに数えました。その場所の `sentences` のうち対象語の ID を含む文から、元の単語カードと同じ日本語を除き、同文を1回とします。使う語は3文、わかればよい語は2文が基準です。会話、宿題、後の場所ではまた出会うので、語の総出現回数とは異なります。

28か所で use 55語、know 36語が各1文不足します。下表の81組は同じ文で複数の語を復習できる案です。各行はその場所の `sentences` への候補で、初回カードの入れ替えや、語を教える順番の変更は要りません。指す行は元の単語カードです。2026-12-19 に作業用のメモリ上で81組を追加し、全72か所の `buildPlace` と `meaningClashes` を実行。検査エラー・英文の衝突・上の数え方での不足はすべて0でした。読みと語調も確かめたうえで採用、調整してください。

| 場所（.json） | 対象語と行 | 練習文案 | 英訳案 |
|---|---|---|---|
| 1-3 | おはよう（16） | おはよう、かっぱさん。 | Morning, Kappa. |
| 1-3 | さようなら（19） | きつねさん、さようなら。 | Goodbye, Kitsune. |
| 1-3 | おやすみなさい（20） | たぬきさん、おやすみなさい。 | Good night, Tanuki. |
| 1-4 | 国（19） | たぬきさんの国は日本ですか。 | Is Tanuki from Japan? |
| 1-5 | 三（13）、四（14）、五（15） | 五、四、三。 | Five, four, three. |
| 1-5 | ありがとう（16） | はい、ありがとう。 | OK, thanks. |
| 1-5 | ありがとうございます（17） | きつねさん、ありがとうございます。 | Thank you, Kitsune. |
| 1-6 | 十（11） | 十ですか。 | Is it ten? |
| 1-7 | あなた（10） | あなたも英語の先生ですか。 | Are you an English teacher too? |
| 1-8 | 外国人（8） | きつねさんも外国人ですか。 | Is Kitsune a foreigner too? |
| 1-8 | 〜歳（11） | 私の友達は十歳です。 | My friend is ten years old. |
| 1-8 | いくつ（12） | 友達はいくつですか。 | How old is your friend? |
| 1-9 | ごめんなさい（22） | ごめんなさい、先生。 | I'm sorry, teacher. |
| 1-9 | どうも（23） | 先生、どうもありがとうございます。 | Thank you very much, teacher. |
| 1-9 | ようこそ（25） | かっぱさん、ようこそ。 | Welcome, Kappa. |
| 1-9 | どういたしまして（26） | たぬきさん、どういたしまして。 | You're welcome, Tanuki. |
| 1-9 | しつれいします（27） | ありがとうございます。しつれいします。 | Thank you. I'll be going now. |
| 2-1 | 物（8） | これはかっぱさんの物ですか。 | Is this Kappa's? |
| 2-2 | 万（11） | これは二万円です。 | This is 20,000 yen. |
| 2-3 | 全部（11） | みかんも全部ください。 | All the mandarin oranges too, please. |
| 2-7 | トイレ（7） | あの店のトイレはどこですか。 | Where's the restroom in that shop over there? |
| 3-9 | 北（15） | 神社は町の北にあります。 | The shrine is in the north of the town. |
| 4-2 | 勤める（12） | 友達はどこの会社に勤めますか。 | Which company will your friend work for? |
| 4-2 | 教室（13）、生徒（14） | 教室に生徒がふたりいます。 | There are two pupils in the classroom. |
| 4-2 | クラス（15） | 友達のクラスは何人ですか。 | How many students are in your friend's class? |
| 4-7 | 辞書（12） | 先生の辞書を使いますか。 | Will you use the teacher's dictionary? |
| 4-7 | ボールペン（15）、紙（21） | ボールペンで紙に番号を書きました。 | I wrote the number on a sheet of paper with a ballpoint pen. |
| 4-7 | 文章（20） | この文章をノートに書きましょう。 | Let's write this passage in our notebooks. |
| 4-8 | 切手（15） | 郵便局で切手を三枚買いました。 | I bought three stamps at the post office. |
| 4-8 | ポスト（17） | あのポストに手紙を入れましょう。 | Let's put the letter in that mailbox over there. |
| 5-1 | 晴れ（4） | 昼は晴れでした。 | It was sunny during the day. |
| 5-1 | 曇り（5） | 明日の朝は曇りですか。 | Will it be cloudy tomorrow morning? |
| 5-1 | 暑い（10） | 私の国は暑いです。 | It's hot in my country. |
| 5-1 | 寒い（11） | 村の朝は寒いですか。 | Is it cold in the village in the morning? |
| 5-1 | 曇る（12） | 午後はくもりますか。 | Will it cloud over in the afternoon? |
| 5-1 | 晴れる（13） | 午後からはれますか。 | Will it clear up in the afternoon? |
| 5-1 | 涼しい（15） | 海の近くは涼しいですよ。 | It's cool by the sea, you know. |
| 5-2 | 暖かい（9）、咲く（10） | 暖かい春に、花が咲きます。 | Flowers bloom in the warm spring. |
| 5-2 | さ来年（13） | さ来年も祭りに行きますか。 | Will you go to the festival again the year after next? |
| 5-3 | 青（4）、緑（14） | 青と緑の花火を見ました。 | I saw blue and green fireworks. |
| 5-3 | 黒（10） | 私の時計は黒です。 | My watch is black. |
| 5-3 | 黒い（11） | 黒い紙を二枚ください。 | Two sheets of black paper, please. |
| 5-4 | 便利（7） | この辞書は便利ですよ。 | This dictionary is useful, you know. |
| 5-4 | 大切（9） | 友達は大切です。 | Friends are important. |
| 5-4 | いろいろ（10） | いろいろな花が咲きました。 | All kinds of flowers bloomed. |
| 5-4 | 立派（11） | 立派な学校ですね。 | It's a fine school, isn't it? |
| 5-4 | 丈夫（12） | この橋は丈夫ですか。 | Is this bridge sturdy? |
| 5-5 | 広い（4） | あの公園は広いですね。 | That park over there is spacious, isn't it? |
| 5-5 | 長い（5） | この道は長いですか。 | Is this road long? |
| 5-5 | 短い（6） | 短い文章を書きました。 | I wrote a short passage. |
| 5-5 | 多い（7） | 駅の前は人が多いです。 | There are a lot of people in front of the station. |
| 5-5 | 少ない（8） | この村は車が少ないです。 | There are few cars in this village. |
| 5-5 | 難しい（9） | この文章は難しいですか。 | Is this passage difficult? |
| 5-5 | やさしい（10） | やさしい本を読みましょう。 | Let's read an easy book. |
| 5-5 | 重い（11） | その箱は重いですか。 | Is that box heavy? |
| 5-5 | 軽い（12） | 軽いカメラが欲しいです。 | I want a lightweight camera. |
| 5-5 | 狭い（15） | 橋の向こうの道は狭いです。 | The road on the other side of the bridge is narrow. |
| 5-5 | 厚い（16） | 厚い辞書を買いました。 | I bought a thick dictionary. |
| 5-5 | 薄い（17） | 薄い本を買いました。 | I bought a thin book. |
| 5-5 | 太い（18） | 太い鉛筆で名前を書きます。 | I write my name with a thick pencil. |
| 5-5 | 細い（19） | 細い道を歩きました。 | I walked along a narrow road. |
| 5-5 | 丸い（20） | 丸い時計を買いました。 | I bought a round clock. |
| 5-7 | もう一度（10）、答える（11） | その質問にもう一度答えます。 | I'll answer that question again. |
| 5-7 | テスト（12） | 日本語のテストは何時からですか。 | What time does the Japanese test start? |
| 5-9 | つまらない（5） | その本はつまらないですか。 | Is that book boring? |
| 5-9 | いい（6）、でも（8） | この店はいいですね。でも、少し高いです。 | This is a nice shop, isn't it? But it's a little expensive. |
| 5-9 | 悪い（7） | 天気が悪いですから、図書館で本を読みます。 | The weather is bad, so I'll read a book at the library. |
| 5-9 | そして（9） | 祭りで友達に会いました。そして、一緒に花火を見ました。 | I met a friend at the festival. And we watched the fireworks together. |
| 5-9 | それから（10） | お茶を飲みました。それから、駅に行きました。 | I drank green tea. Then I went to the station. |
| 5-9 | しかし（11） | この店は狭いです。しかし、人が多いです。 | This shop is small. However, there are a lot of people here. |
| 6-5 | 洋服（13）、スカート（17） | 洋服の店でスカートを買いました。 | I bought a skirt at a clothing shop. |
| 6-5 | ネクタイ（21）、締める（25） | 兄は青いネクタイを締めています。 | My older brother is wearing a blue tie. |
| 6-5 | ボタン（24） | この上着のボタンは何色ですか。 | What colour are the buttons on this jacket? |
| 6-9 | 一月（12） | この仕事は一月かかりました。 | This job took a month. |
| 7-6 | アパート（18） | 駅の前に新しいアパートがあります。 | There's a new apartment building in front of the station. |
| 8-2 | いただきます（4） | きつねさん、ありがとうございます。いただきます。 | Thank you, Kitsune. Let's eat! |
| 8-2 | ごちそうさまでした（5） | ごちそうさまでした。魚がおいしかったです。 | Thank you for the meal. The fish was delicious. |
| 8-7 | グラム（14） | 魚を五百グラム買いました。 | I bought 500 grams of fish. |
| 8-9 | どなた（5） | どなたの傘ですか。 | Whose umbrella is it? |
| 8-9 | 結構（10） | ありがとうございます。でも、もう結構です。 | Thank you, but I've had enough. |
| 8-9 | ほか（11） | ほかに何かありますか。 | Is there anything else? |

## 確認をお願いします

- 採用した日本語の変更は、対になる英訳、設問・別解・理由、必要な読み指定にも反映してください。6-9 の追加候補「一月」は期間の「ひとつき」です。
- 全72か所の教材生成・英文衝突検査と、変更後の例文数の再集計をお願いします。6-3 L3 は、選択と音読で誤用を言わせなくなったことを確認してください。
- 1レッスンで新語が4語を超える箇所については、[アプリ側の依頼](../app/2026-12-19_reviewからapp_N5全町再点検.md) の4節と合わせて、語の配分または復習を挟む位置を相談してください。
- 教材 PR ができたら、[review](../review/) に点検を依頼してください。録音と本番反映は nihongo-app へお願いします。

## 結果（nihongo-content、2026-12-19）

[#257](https://github.com/s1300105/nihongo-school/pull/257) で対応しました。1〜5 節の案をほぼそのまま採り、練習文 81 文も足しました。足した後の再集計で、例文が足りない語は 0 です。案と違えた所（作文の題を 40 字に収めた、2-9 に八百屋の文を 2 つ足した、所要時間の英語を全部の場所でそろえた など）は #257 の本文にあります。1 レッスンの新しい語の数は、アプリ側の出し方が決まってから語の割り当てを動かします。
