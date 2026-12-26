# 単語カードの、言いかけで終わる説明 27 件を最後まで書いてほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-26 |
| 受けた日 | 2026-12-26 |
| 済んだ日 | 2026-12-26 |
| PR | #1093 |
| 関係する文書 | [教材の構成.md](../../教材の構成.md) の 5.7 節 |

## 何のため

ユーザーの言葉：「パンの詳細解説のカードに "Bread. The counter depends on whether you mean a roll, a loaf or a slice." とありますが、これを書くなら、実際にどうなるかまで書くべきでは？ このような単語カードで同じように中途半端な解説がないかを調べてほしい」

`content/syllabus/n5/word-notes.json`（700 語）と `n4/word-notes.json`（612 語）の使い方のメモを、main `7e63e37` で全部読みました。「違いがある」「別の語を使う」「例外がある」と言うだけで、答えがないメモが 27 件ありました（N5 が 24、N4 が 3）。

原因の一つは「まだ教えていない語を使わない」という決まりです。[N5 全町の再点検](2026-12-19_reviewからcontent_N5全町再点検.md)の 2 節で、パンと国の説明から、まだ習わない語を消して、言いかけの文だけを残しました。この 2 件は、今回の案を優先してください。

## してほしいこと

### 1. メモを直す

英文は案です。もっと良い言い方があれば変えてかまいませんが、答え（語・読み・例）は必ず入れてください。

**N5（24 件）**

| 語 | 足りないこと | 直しの案（`note` の全文） |
|---|---|---|
| パン | 数え方が変わると言うだけで、どう数えるかがない | Bread. Count rolls with 〜個 (一個 いっこ), loaves with 〜斤 (いっきん for one) and slices with 〜枚 (一枚 いちまい). |
| 国 | ていねいな言い方があると言うだけ | Country. Politely, about someone else's country: お国 (おくに). |
| 降りる | 「次の場所で出る」で終わる | To get off. Polite: 降ります. What you get off takes を: 電車を降ります (I get off the train). |
| 勉強 | 「あとで出る」で終わる | Study, studying: 日本語の勉強は好きですか. “To study” is 勉強します. |
| 暑い | 別の語があると言うだけ | Hot, for the weather or a place: 昼は暑いです. Hot things you touch, like tea, are 熱い (also read あつい). |
| 寒い | 別の語があると言うだけ | Cold, for the weather or a place: 夜は寒いです. Cold things you touch, like water, are 冷たい (つめたい). |
| お父さん | 「もっとふつうの語」が何かない | Father. Use it for someone else's father, and when talking to your own. When you tell others about your own father, say 父 (ちち). |
| お母さん | お父さんとそろえる（自分の母の言い方がない） | Mother. Use it for someone else's mother, and when talking to your own. When you tell others about your own mother, say 母 (はは). |
| 兄 | ていねいな語が何かない | My older brother, read あに. Use it only for your own family; someone else's older brother is お兄さん (おにいさん). |
| 姉 | ていねいな語が何かない | My older sister, read あね. Use it only for your own family; someone else's older sister is お姉さん (おねえさん). |
| 奥さん | 自分の妻の言い方がない | Wife — someone else's: 船の人の奥さん. For your own wife, say 妻 (つま). |
| 四 | 「し」と読む語が何かない。「よ」もない | 4. Usually read よん, or し when you count 1-2-3-4. It is し in 四月 (しがつ, April) and よ in 四時 (よじ, 4 o'clock). し sounds like “death”, so よん is more common. |
| 七 | いつ「しち」と読むかがない | 7. Read なな, or しち as in 七時 (しちじ, 7 o'clock) and 七月 (しちがつ, July). |
| 九 | いつ「く」と読むかがない | 9. Read きゅう, but く in 九時 (くじ, 9 o'clock) and 九月 (くがつ, September). |
| 日本 | いつ「にっぽん」と読むかがない | Japan. Usually read にほん. にっぽん is common when people cheer for a Japanese team. |
| 船 | 「せん」と読む語の例がない | A boat or ship, from a small river ferry to a big ship. Read ふね; in longer words often せん, as in 船長 (せんちょう, captain). |
| 果物 | 「特別な読み」が何のことかわからない | Fruit in general. The two kanji together are read くだもの. |
| さようなら | かわりにふだん何と言うかがない | Goodbye. It can sound formal or suggest a long separation. Friends more often say じゃ、また (see you). |
| 〜ごろ | 長さには使えないと言うだけで、何を使うかがない | Around a point in time, as in 三時ごろ (around 3:00). For a length of time, use 〜ぐらい: 三十分ぐらい (about 30 minutes). |
| 多い | 名詞の前で何と言うかがない | Many, a lot: 人が多いです (there are a lot of people). Use it with が and です. Before a noun, say たくさんの: たくさんの人 (a lot of people). |
| 男 | 人をさすとき何と言うかがない | Man, male. Before a noun it means male: 男の先生 (a male teacher). On its own it sounds rough about a person; say 男の人 (a man). |
| 女 | 人をさすとき何と言うかがない | Woman, female. Before a noun it means female: 女の先生 (a female teacher). On its own it sounds rough about a person; say 女の人 (a woman). |
| 十日 | 「ほとんどの日」の例外がない | The 10th of a month, read とおか. From the 11th, days are number + にち, except the 14th (じゅうよっか), the 20th (はつか) and the 24th (にじゅうよっか). |
| 〜階 | 音が変わる 6・8・10 階が抜けている | … floor: 一階 いっかい (1st, ground floor), 二階 にかい, 三階 さんがい, 四階 よんかい, 六階 ろっかい, 八階 はっかい, 十階 じゅっかい. 何階 なんがい asks which floor. |

**N4（3 件）**

| 語 | 足りないこと | 直しの案（`note` の全文） |
|---|---|---|
| 気 | 言い方を並べただけで、意味がない | The mind, spirit. Used in many phrases: 気をつける (to be careful), 気になる (to be on your mind). |
| 過ぎる | 「〜すぎる」の例がない | To pass, to go past: 三時を過ぎました. After a verb or adjective it means “too much”: 食べすぎました (I ate too much). |
| 差し上げる | 気をつけてと言うだけで、かわりの言い方がない | To give to someone above you. The polite あげる. It can sound like you are making a lot of what you give, so when you hand something over, just say どうぞ. |

### 2. 決まりを足す

`docs/教材の構成.md` の 5.7 節に、次の決まりを足す。

- 使い方のメモで「違いがある」「別の語がある」「例外がある」と書くときは、その答え（語・読み・例）まで書く。書けないなら、触れない。
- 答えがまだ教えていない語になるときは、読みを添えて、その語を出してよい（例：父 (ちち)）。例文の中では、今までどおり習った語だけを使う。

「似た語の違い」の行の「まだ教えていない語を使わない」とぶつかるので、そこにもこの例外を書く。

## 変えないこと

- `note` のほか（品詞・反対の語・仲間の語・動詞の種類）。
- 「(later)」と書いてあっても、形をもう見せているメモ（売る の 売っています、買い物 の 買い物をします）。

## 気をつけること

- 「一斤」と漢字で書くと、ふりがなが「いちきん」になります。案では「〜斤 (いっきん for one)」と書いて避けました。
- 新しい漢字の語（斤・父・船長）が入るので、`apps/web/src/lib/furigana-words.json` を `scripts/furigana.ts` で作り直す。

## 確かめ方

- `pnpm -r test` が通る（ほぼ同じ文で手元で試し、`apps/web` のテストは全部通りました。違いは、パンの「一斤」の書き方だけです）。
- 上の 27 語のメモに、答えが入っている。
- 録音の作り直しは要らない（メモは読み上げない）。本番のデータベースへの反映は nihongo-app がする。
