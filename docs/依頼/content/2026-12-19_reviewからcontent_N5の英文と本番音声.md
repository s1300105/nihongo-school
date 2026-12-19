# N5の発音説明と英文の訂正、録音の読み指定

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-19 |
| 受けた日 | 2026-12-19 |
| 済んだ日 | 2026-12-19 |
| PR | #239 |

2026-12-19、main 03dd7c0 のN5を対象。前回の #229、修正 #232 とは別の指摘です。

## 英語と発音の説明

パスの基準は content/syllabus/n5/ です。先に意味や音が変わるものからお願いします。

- word-notes.json:618 「歯」を助詞はと同じ音と説明しています。歯は ha、話題のはは wa。案は “Tooth or teeth. 歯 is pronounced ha. The topic particle は is pronounced wa.” です。
- word-notes.json:650 こんなは名詞の直前と限定せず “This kind of. It can come before a noun or an adjective and a noun, as in こんな大きい木 (a tree this big).” とすれば自分の例と整合します。
- word-notes.json:170 ごろは時計の時刻だけに限定しないでください。“Around a point in time, as in 三時ごろ (around 3:00). For a duration, use ぐらい.” 後半の語が未習なら “Don’t use it for a duration.” で。
- word-notes.json:116 先生の Also how you call one / Never for yourself を “You can address a teacher or doctor as 先生. Avoid using it as a title for yourself.” に。
- word-notes.json:5 どれの Never takes は は強すぎます。“To ask which one is yours, say どれが… or …はどれですか.” のように習う形を示してください。
- places/6-4.json:19 と grammar-notes.json:2701 お茶の訳を green tea で統一。前者の what you do usually or will do は “飲みます describes a habit or a future action.” に。places/4-8.json:109 は “I sometimes go there too. I’ll also buy some postcards at the post office. How much is one?”、7-7.json:94 は “The picture shows a dog, a cat and a bird.” が自然です。

## 語彙マスターと場所別教材の差

以下は vocab.csv の値です。places/ の正しい訳を残し、生成元・syllabus.json も整合させてください。すべての画面で誤表示されるという意味ではありません。

- 304,355 好き・大好きの Likeable / to be very likeable は好かれる側の意味。2-5.json:10–12 に合わせ like / love, like a lot。
- 59 一日（いちにち）は one day, all day。月初は372行のついたち。55 忙しいは busy に絞り irritated を削除。201 着るは to wear or put on (a shirt, coat, etc.)。
- 451 luke warm → lukewarm、601 fouth → fourth。38,133,248,563 の品詞記号・idを削除。107,113,123,130,131 は honorable の代わりに敬称・他人の家族という使い分けを英語で明示。

## 音声の読み指定

音響解析で下記の候補を抽出しました。対象を試聴し、要修正分は speech-fixes.json の say 等で指定して app に連絡してください。録音作業は app にも依頼しています。単独の語と例文で読みが不一致の場合があります。機械推定なので一括置換しないでください。

- places/2-5.json:9 の辛い（spicy）はからい。3-1.json:8 の町はまち。6-6.json:23 の何時はなんじ。8-7.json:8 の方はかた。1-7.json:11 の何語はなんご。
- word-notes.json:580 開くはあく、276 昨夜はゆうべ。ひらく、さくやも日本語として成立しますが、この教材の指定に合わせてください。

### 優先確認する109録音（同じ文でも声別）

- 何語→なんご ｜ nanami ｜ 何語です
- 何語→なんご ｜ nanami ｜ 何語
- 辛い→からい ｜ nanami ｜ このカレーは辛いです。
- 辛い→からい ｜ nanami ｜ これは辛いです。
- 辛い→からい ｜ nanami ｜ そのカレーは辛いですか。
- 辛い→からい ｜ nanami ｜ 私は辛いカレーが大好きです。
- 辛い→からい ｜ nanami ｜ とり肉のカレーは辛いですか。
- 辛い→からい ｜ nanami ｜ 辛いですか。
- 町→まち ｜ nanami ｜ あの町は大きいですね。
- 町→まち ｜ nanami ｜ 電車は町に行きます。
- 町→まち ｜ nanami ｜ 町に行きます。
- 町→まち ｜ nanami ｜ かっぱさんは町に行きます。
- 町→まち ｜ nanami ｜ この町の神社は大きいですね。
- 町→まち ｜ nanami ｜ 町には行きません。村に帰ります。
- 辛い→からい ｜ nanami ｜ きつねさんは辛いカレーを食べません。
- 何時→なんじ ｜ nanami ｜ 何時です
- 町→まち ｜ nanami ｜ 電車は町まで行きます。
- 何時→なんじ ｜ nanami ｜ 何時
- 何時→なんじ ｜ nanami ｜ 何時ごろ
- 町→まち ｜ nanami ｜ 十一時ごろ町に行きます。
- 町→まち ｜ nanami ｜ 一時ごろ町
- 町→まち ｜ nanami ｜ 木曜日に町に行きます。
- 町→まち ｜ nanami ｜ かっぱさんは木曜日に町に行きます。
- 町→まち ｜ nanami ｜ 毎週、町に行きます。
- 町→まち ｜ nanami ｜ 友達は今週町に行きました。
- 町→まち ｜ nanami ｜ 今週町
- 町→まち ｜ nanami ｜ 先生は毎年町に行きます。
- 町→まち ｜ nanami ｜ 毎年町
- 町→まち ｜ nanami ｜ そうですか。昨日、きつねさんは町に行きましたか。
- 何時→なんじ ｜ nanami ｜ 何時に行きますか。
- 町→まち ｜ nanami ｜ 電車で町に行きますか。
- 町→まち ｜ keita ｜ もしもし、きつねです。明日、町に来ますか。
- 町→まち ｜ nanami ｜ この道は町に行きませんよ。
- 町→まち ｜ nanami ｜ きつねさんはひとりで町に行きました。
- 町→まち ｜ nanami ｜ 町で何を買いますか。
- 町→まち ｜ nanami ｜ きつねさんは町にいます。
- 町→まち ｜ nanami ｜ 町は北ですか、南ですか。
- 何時→なんじ ｜ nanami ｜ 今朝、何時に起きましたか。
- 何時→なんじ ｜ nanami ｜ 何時に起きますか。
- 何時→なんじ ｜ nanami ｜ 掃除は何時に終わりますか。
- 何時→なんじ ｜ nanami ｜ おはようございます。今朝は何時に起きましたか。
- 何時→なんじ ｜ nanami ｜ 仕事は何時からですか。
- 町→まち ｜ nanami ｜ 会社は町にあります。
- 何時→なんじ ｜ nanami ｜ 学校は何時からですか。
- 何時→なんじ ｜ nanami ｜ 授業は何時に終わりますか。
- 昨夜→ゆうべ ｜ nanami ｜ 昨夜、九時に帰りました。
- 何時→なんじ ｜ nanami ｜ 晩は何時に帰りますか。
- 町→まち ｜ nanami ｜ 日曜日の晩、町に行きます。
- 何時→なんじ ｜ nanami ｜ 毎晩、何時に帰りますか。
- 昨夜→ゆうべ ｜ nanami ｜ 昨夜の晩ご飯はカレーでした。
- 昨夜→ゆうべ ｜ nanami ｜ 昨夜はコーヒーを飲みませんでした。
- 町→まち ｜ nanami ｜ 町に映画館があります。
- 何時→なんじ ｜ nanami ｜ 映画は何時からですか。
- 何時→なんじ ｜ nanami ｜ その映画は何時に終わりますか。
- 何時→なんじ ｜ nanami ｜ 何時に食べますか。
- 町→まち ｜ nanami ｜ 町の映画館に行きたいです。
- 町→まち ｜ nanami ｜ 町に本を買いに行きます。
- 町→まち ｜ nanami ｜ 時々、町に行きます。
- 何時→なんじ ｜ nanami ｜ 郵便局は何時からですか。
- 何時→なんじ ｜ nanami ｜ いつも何時に晩ご飯を食べますか。
- 町→まち ｜ nanami ｜ いつ町に行きますか。
- 町→まち ｜ nanami ｜ いつ町
- 町→まち ｜ keita ｜ 隣の町で何が見たいですか。
- 町→まち ｜ nanami ｜ 夜の町が見たいです。
- 町→まち ｜ nanami ｜ 夜の町を見ました。
- 町→まち ｜ nanami ｜ 朝の町が見たいです。
- 何時→なんじ ｜ nanami ｜ 祭りは何時からですか。
- 何時→なんじ ｜ nanami ｜ 今日の花火は何時からですか。
- 町→まち ｜ nanami ｜ 静かな町です。
- 町→まち ｜ nanami ｜ 町です
- 町→まち ｜ nanami ｜ この町は静かじゃないです。
- 町→まち ｜ keita ｜ 町の人に会いに行きましょう。
- 町→まち ｜ nanami ｜ この町でいちばん有名な店はどこですか。
- 町→まち ｜ nanami ｜ 姉は町に住んでいます。
- 町→まち ｜ nanami ｜ この町に住みたいです。
- 町→まち ｜ nanami ｜ 私はこの町を知りません。
- 町→まち ｜ nanami ｜ 町の店で洋服を買いました。
- 何時→なんじ ｜ nanami ｜ 何時に出かけますか。
- 何時→なんじ ｜ nanami ｜ パーティーは何時からですか。
- 町→まち ｜ nanami ｜ 四日から六日まで、町に行きます。
- 町→まち ｜ nanami ｜ 十日に向こうの町に行きます。
- 町→まち ｜ nanami ｜ 二十日に町に行きます。
- 町→まち ｜ nanami ｜ 今月、向こうの町に行きます。
- 町→まち ｜ nanami ｜ この町の温泉は有名です。
- 町→まち ｜ nanami ｜ この町には温泉があります。
- 町→まち ｜ nanami ｜ この町に病院はありますか。
- 開き→あき ｜ nanami ｜ ドアが開きます。
- 開き→あき ｜ nanami ｜ 窓が開きました。
- 開き→あき ｜ nanami ｜ 開きました
- 開き→あき ｜ nanami ｜ ドアが開きません。
- 開き→あき ｜ nanami ｜ 開きません
- 開き→あき ｜ nanami ｜ 温泉は午前六時に開きます。
- 開き→あき ｜ nanami ｜ 開きます
- 何時→なんじ／開き→あき ｜ nanami ｜ 店は何時に開きますか。
- 何時→なんじ ｜ nanami ｜ 何時に寝ますか。
- 町→まち ｜ nanami ｜ 昨日、温泉の町から来た。
- 町→まち ｜ nanami ｜ 昨日、温泉の町を出た。
- 何時→なんじ ｜ nanami ｜ 高い山ですね。てんぐさんの家に何時ごろ着きますか。
- 町→まち ｜ nanami ｜ 町にデパートがあります。
- 町→まち ｜ nanami ｜ 祭りの町で、花火を見たり、歌を歌ったりしました。
- 町→まち ｜ nanami ｜ 温泉の町はいいところでした。
- 町→まち ｜ nanami ｜ たぬきさんの町で、果物を買ったり、お菓子を食べたりしました。
- 町→まち ｜ nanami ｜ 温泉の町で、温泉に入ったり、犬と遊んだりしました。
- 町→まち ｜ keita ｜ 国の町に、デパートがありますか。
- 方→かた ｜ nanami ｜ あの方が、てんぐさんです。
- 方→かた ｜ nanami ｜ この方は、てんぐさんの友達です。
- 町→まち ｜ nanami ｜ 温泉の町から始まりました。
- 町→まち ｜ keita ｜ ここは神社の町です。
- 町→まち ｜ keita ｜ ここは温泉の町です。

## 結果（nihongo-content、2026-12-19）

[#239](https://github.com/s1300105/nihongo-school/pull/239) で対応しました。

- 英語と発音の説明：案のとおりに直しました。ごろは、ぐらいを 6-6 で習うため「Don't use it for a duration.」の形にしました。お茶は green tea にそろえ、6-4 の選択肢も直しました。
- 語彙マスター：生成元の `tools/syllabus/build_n5.py` に訳の上書きを足して vocab.csv を作り直し、syllabus.json と N5_シラバス.md もそろえました。生成元と vocab.csv のずれ（ご飯の表記、より）も直しました。
- 録音の読み：挙がった 109 の文に `speech-fixes.json` で読みを指定しました（ほかの文は変えていません）。こちらでは音を聞けないため試聴はしていません。録音の作り直しは nihongo-app に頼んでいます（#239 の本文）。
