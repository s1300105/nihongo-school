"""Builds the N5 teaching inventory (content/syllabus/n5/vocab.csv and grammar.csv).

Starts from the N5 words in data/levels/vocab.csv and applies the decisions written below: one row per word
(the same JMdict entry written several ways becomes one row), readings and spellings a learner should meet
first, and a tier for each word:

  use   = taught to be used (the learner meets it 15-20 times; docs/教材の構成.md)
  know  = taught to be understood when read or heard (fewer meetings, never required in answers)
  skip  = not taught in N5 (old, or the same word as another row)

Words N5 scenes need that the list lacks are added at the end (source "added").
Kana (kana.csv) are the characters and rules taught in Kappa's Pond.
Grammar is the 40 N5 patterns of data/levels/grammar.csv, split into single teaching points and supplemented.

Run:  python3 -I tools/syllabus/build_n5.py   (from the repository root)
The inputs are CC BY-SA 4.0 (see data/levels/SOURCES.md), so the outputs are too.
"""

import csv
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "content", "syllabus", "n5")

# lemma (or lemma_reading, checked first) -> (written form, reading). Wrong first readings, and the spelling
# learners see.
FIX = {
    "一日_ついたち": ("一日", "ついたち"),
    "魚": ("魚", "さかな"),
    "一人": ("一人", "ひとり"),
    "二人": ("二人", "ふたり"),
    "一日": ("一日", "いちにち"),
    "一昨日": ("おととい", "おととい"),
    "一昨年": ("おととし", "おととし"),
    "毎月": ("毎月", "まいつき"),
    "七日": ("七日", "なのか"),
    "本当": ("本当", "ほんとう"),
    "黄色": ("黄色", "きいろ"),
    "門": ("門", "もん"),
    "入口": ("入口", "いりぐち"),
    "皆": ("みんな", "みんな"),
    "夜": ("夜", "よる"),
    "六": ("六", "ろく"),
    "四": ("四", "よん"),
    "七": ("七", "なな"),
    "終る": ("終わる", "おわる"),
    "曲る": ("曲がる", "まがる"),
    "明い": ("明るい", "あかるい"),
    "未だ": ("まだ", "まだ"),
    "何時": ("いつ", "いつ"),
    "如何": ("どう", "どう"),
    "何の": ("どの", "どの"),
    "此処": ("ここ", "ここ"),
    "此の": ("この", "この"),
    "其処": ("そこ", "そこ"),
    "其の": ("その", "その"),
    "貴方": ("あなた", "あなた"),
    "有る": ("ある", "ある"),
    "居る": ("いる", "いる"),
    "要る": ("要る", "いる"),
    "為る": ("する", "する"),
    "遣る": ("やる", "やる"),
    "然し": ("しかし", "しかし"),
    "煩い": ("うるさい", "うるさい"),
    "不味い": ("まずい", "まずい"),
    "温い": ("ぬるい", "ぬるい"),
    "丁度": ("ちょうど", "ちょうど"),
    "又": ("また", "また"),
    "良く": ("よく", "よく"),
    "側": ("そば", "そば"),
    "所": ("ところ", "ところ"),
    "掛かる": ("かかる", "かかる"),
    "掛ける": ("かける", "かける"),
    "付ける": ("つける", "つける"),
    "出来る": ("できる", "できる"),
    "分かる": ("わかる", "わかる"),
    "伯母さん": ("おばさん", "おばさん"),
    "易しい": ("やさしい", "やさしい"),
    "鞄": ("かばん", "かばん"),
    "眼鏡": ("めがね", "めがね"),
    "葉書": ("はがき", "はがき"),
    "無くす": ("なくす", "なくす"),
    "上げる": ("あげる", "あげる"),
    "浴びる": ("浴びる", "あびる"),
    "あびる": ("浴びる", "あびる"),
    "御飯": ("ご飯", "ごはん"),
    "朝御飯": ("朝ご飯", "あさごはん"),
    "昼御飯": ("昼ご飯", "ひるごはん"),
    "晩御飯": ("晩ご飯", "ばんごはん"),
}

# written_reading (after FIX) -> meaning_en. The source list's meaning is wrong for a learner, mistyped, or carries
# dictionary marks. The meanings follow the place files (content/syllabus/n5/places/).
MEANING = {
    "お茶_おちゃ": "tea, green tea",
    # American spelling, and the meanings the lessons teach (docs/教材の書き方.md, 3 節)
    "八百屋_やおや": "fruit and vegetable shop",
    "よろしくおねがいします_よろしくおねがいします": "I look forward to getting to know you; thank you in advance",
    "色_いろ": "color",
    "飛行機_ひこうき": "airplane",
    "メートル_メートル": "meter",
    "嫌い_きらい": "don't like",
    "好き_すき": "like",
    "大好き_だいすき": "love, like a lot",
    "一日_いちにち": "one day, all day",
    "一日_ついたち": "the 1st (of a month)",
    "忙しい_いそがしい": "busy",
    "着る_きる": "to wear or put on (a shirt, coat, etc.)",
    "ぬるい_ぬるい": "lukewarm",
    "四日_よっか": "four days, the 4th (of a month)",
    "ありがとう_ありがとう": "thanks",
    "おはよう_おはよう": "good morning (to friends)",
    "こんにちは_こんにちは": "hello, good day (daytime greeting)",
    "六_ろく": "six",
    "お母さん_おかあさん": "mother (someone else's, or what you call your own)",
    "お父さん_おとうさん": "father (someone else's, or what you call your own)",
    "お兄さん_おにいさん": "older brother (someone else's, or what you call your own)",
    "お姉さん_おねえさん": "older sister (someone else's, or what you call your own)",
    "奥さん_おくさん": "wife (someone else's)",
}

# Not taught in N5: old things, and second rows of one word (the reason is shown in the review document).
SKIP = {
    "灰皿": "古い（喫煙具）",
    "フィルム": "古い",
    "テープ": "古い",
    "テープレコーダー": "古い",
    "ラジオカセット": "古い",
    "ラジカセ": "古い",
    "レコード": "古い",
    "マッチ": "古い",
    "万年筆": "古い",
    "背広": "古い（今はスーツ）",
    "ワイシャツ": "古い（今はシャツ）",
    "字引": "古い（辞書と同じ）",
    "そうして": "そしてと同じ",
    "良い": "いいと同じ（いいを教える）",
    "私_わたくし": "わたしと同じ（わたしを教える）",
    "何_なん": "なにと同じ語（読み分けは文法で教える）",
    "キロ": "キログラム・キロメートルの略",
    "より": "比べる言い方は文法で教える（G68）",
}

# Taught to be understood, not used.
KNOW = set("""
自動車 警官 大使館 作文 文章 縦 大勢 二十歳 一月 キログラム キロメートル グラム メートル 遣る 然し 方_かた 辺 立派
丈夫 家庭 ストーブ たばこ 吸う 葉書 封筒 切手 ポスト 洋服 上着 締める 鳴く 吹く 曇る 晴れる 貼る 弾く 勤める テスト
クラス 教室 授業 生徒 宿題 鉛筆 ボールペン ノート 本棚 花瓶 廊下 玄関 冷蔵庫 エレベーター 交差点 おまわりさん 死ぬ
消える 薄い 厚い 太い 細い 丸い 弱い 強い 温い 不味い 背 鼻 耳 茶色 大きな 小さな 零 一昨年 さ来年 先 ほか 初め
夕飯 昨夜 差す 並べる 渡す 呼ぶ 頼む 無くす 飛ぶ 答える 辞書 新聞 雑誌 手紙 ラジオ ニュース ペット ギター プール
スリッパ ハンカチ ネクタイ セーター コート スカート ズボン 帽子 靴下 ポケット ボタン ナイフ カップ ベッド 戸 門 庭
銀行 郵便局 図書館 映画館 デパート アパート 食堂 交番 地下鉄 洗濯 掃除 結婚 鍵 眼鏡 電気 紙 箱 お皿 ちゃわん
せっけん 塩 砂糖 バター 牛肉 豚肉 とり肉 飴 煩い 汚い 狭い 涼しい 北 南 東 西
コピー カレンダー だんだん それでは さあ 結構 大変 ゆうべ 毎年 毎月 一昨日
""".split())

# Words N5 scenes need that the source list lacks: (written, reading, pos, meaning, tier, note).
ADD = [
    ("日本", "にほん", "noun", "Japan", "use", "基本"),
    ("日本語", "にほんご", "noun", "Japanese (language)", "use", "基本"),
    ("〜語", "ご", "suffix", "... language", "use", "基本"),
    ("〜人", "じん", "suffix", "... person (nationality)", "use", "基本"),
    ("〜さん", "さん", "suffix", "Mr./Ms. ...", "use", "基本"),
    ("そう", "そう", "adverb", "so; that way (そうです)", "use", "基本"),
    ("円", "えん", "suffix", "yen", "use", "数え方"),
    ("〜時", "じ", "suffix", "... o'clock", "use", "数え方"),
    ("〜分", "ふん", "suffix", "... minutes", "use", "数え方"),
    ("〜月", "がつ", "suffix", "(name of a month)", "use", "数え方"),
    ("〜歳", "さい", "suffix", "... years old", "use", "数え方"),
    ("〜人", "にん", "suffix", "(counter for people)", "use", "数え方"),
    ("〜枚", "まい", "suffix", "(counter for flat things)", "use", "数え方"),
    ("〜本", "ほん", "suffix", "(counter for long things)", "use", "数え方"),
    ("〜個", "こ", "suffix", "(counter for small things)", "use", "数え方"),
    ("〜階", "かい", "suffix", "... floor", "know", "数え方"),
    ("〜回", "かい", "suffix", "... times", "use", "数え方"),
    ("〜番", "ばん", "suffix", "number ...", "use", "数え方"),
    ("〜ごろ", "ごろ", "suffix", "about (a time)", "use", "数え方"),
    ("〜ぐらい", "ぐらい", "suffix", "about (an amount)", "use", "数え方"),
    ("いらっしゃいませ", "いらっしゃいませ", "expression", "welcome (in a shop)", "know", "買い物"),
    ("りんご", "りんご", "noun", "apple", "use", "買い物"),
    ("みかん", "みかん", "noun", "mandarin orange", "use", "買い物"),
    ("店員", "てんいん", "noun", "shop clerk", "know", "場面の語"),
    ("船", "ふね", "noun", "boat; ship", "use", "場面の語"),
    ("神社", "じんじゃ", "noun", "shrine", "use", "場面の語"),
    ("お寺", "おてら", "noun", "temple", "know", "場面の語"),
    ("祭り", "まつり", "noun", "festival", "use", "場面の語"),
    ("花火", "はなび", "noun", "fireworks", "use", "場面の語"),
    ("温泉", "おんせん", "noun", "hot spring", "use", "場面の語"),
    ("〜杯", "はい", "suffix", "(counter for cups and glasses)", "use", "数え方"),
]

# Grammar teaching points: (draft id, pattern, meaning, example, example_en, source pattern in grammar.csv or "").
# The order is a first draft; the syllabus (places) decides the real order. Ids are given again in order (G01...).
# N5 patterns of grammar.csv taught later instead (decided 2026-12-12).
NOT_N5 = {"〜ほうがいい": "N4 で教える"}

GRAMMAR = [
    ("G01", "N は N です", "X is Y", "わたしは ケンです。", "I am Ken.", "は|です"),
    ("G02", "N じゃないです", "X is not Y", "わたしは 学生じゃないです。", "I'm not a student.", ""),
    ("G03", "〜か（質問）", "question marker", "学生ですか。", "Are you a student?", ""),
    ("G04", "はい、そうです／いいえ、ちがいます", "yes / no answers", "はい、そうです。", "Yes, that's right.", ""),
    ("G05", "N の N", "of; 's", "わたしの 名前", "my name", ""),
    ("G06", "も", "too; also", "わたしも 学生です。", "I'm a student too.", "も"),
    ("G07", "これ／それ／あれ／どれ", "this / that / that over there / which", "これは 何ですか。", "What is this?", ""),
    ("G08", "この／その／あの／どの N", "this N / that N", "この 魚は いくらですか。", "How much is this fish?", ""),
    ("G09", "ここ／そこ／あそこ／どこ", "here / there / over there / where", "トイレは どこですか。", "Where is the toilet?", ""),
    ("G10", "何／だれ（質問の言葉）", "what / who", "あの 人は だれですか。", "Who is that person?", ""),
    ("G11", "数と いくら（〜円）", "numbers and prices", "この りんごは 百円です。", "This apple is 100 yen.", ""),
    ("G12", "N を ください", "N, please", "お茶を ください。", "Tea, please.", ""),
    ("G13", "数え方（〜つ・〜人・〜枚・〜本）", "counters", "りんごを 三つ ください。", "Three apples, please.", ""),
    ("G14", "〜時〜分・何時", "telling the time", "今 三時です。", "It's three o'clock now.", ""),
    ("G15", "〜から〜まで", "from ... to ...", "九時から 五時までです。", "It's from 9 to 5.", ""),
    ("G16", "〜ね／〜よ", "sentence endings (agreeing / telling)", "いい 天気ですね。", "Nice weather, isn't it?", ""),
    ("G17", "〜ます", "polite verb (now, habit, future)", "毎日 お茶を 飲みます。", "I drink tea every day.", ""),
    ("G18", "〜ません", "polite verb, negative", "お酒は 飲みません。", "I don't drink alcohol.", ""),
    ("G19", "〜ました／〜ませんでした", "polite verb, past", "きのう 映画を 見ました。", "I watched a movie yesterday.", ""),
    ("G20", "を", "object marker", "パンを 食べます。", "I eat bread.", "を"),
    ("G21", "に（時）", "at (a time)", "七時に 起きます。", "I get up at seven.", "に"),
    ("G22", "に／へ（行き先）", "to (a place)", "駅に 行きます。", "I go to the station.", "に/へ"),
    ("G23", "で（場所）", "at (where something happens)", "公園で 遊びます。", "I play in the park.", "で"),
    ("G24", "で（手段）", "by (means)", "バスで 行きます。", "I go by bus.", "で"),
    ("G25", "と（いっしょに）", "with (someone)", "友達と 行きます。", "I go with a friend.", "と"),
    ("G26", "N と N", "and (between nouns)", "パンと 卵を 買います。", "I buy bread and eggs.", "と"),
    ("G27", "N や N（など）", "and so on", "りんごや みかんを 買いました。", "I bought apples, oranges and so on.", "や"),
    ("G28", "N が あります", "there is (a thing)", "池が あります。", "There is a pond.", "〜があります"),
    ("G29", "N が います", "there is (a person, an animal)", "かっぱが います。", "There is a kappa.", "〜がいます"),
    ("G30", "場所の言い方（上・下・中・となり）", "where things are", "かばんは いすの 上に あります。", "The bag is on the chair.", ""),
    ("G31", "い形容詞（〜いです・〜い N）", "i-adjectives", "大きい 池ですね。", "What a big pond.", ""),
    ("G32", "い形容詞の否定（〜くないです）", "i-adjectives, negative", "高くないです。", "It's not expensive.", ""),
    ("G33", "い形容詞の過去（〜かったです）", "i-adjectives, past", "おいしかったです。", "It was delicious.", ""),
    ("G34", "な形容詞（〜です・〜な N）", "na-adjectives", "しずかな 町です。", "It's a quiet town.", ""),
    ("G35", "な形容詞の否定と過去", "na-adjectives, negative and past", "ひまじゃなかったです。", "I wasn't free.", ""),
    ("G36", "N が 好きです／きらいです", "like / dislike", "魚が 好きです。", "I like fish.", ""),
    ("G37", "N が 上手です／下手です", "good at / bad at", "歌が 上手ですね。", "You sing well.", ""),
    ("G38", "N が わかります", "understand", "日本語が 少し わかります。", "I understand a little Japanese.", ""),
    ("G39", "とても／あまり〜ない", "very / not very", "あまり 高くないです。", "It's not very expensive.", ""),
    ("G40", "〜から（理由）", "because", "暑いですから、水を 飲みます。", "It's hot, so I'll drink water.", "〜から"),
    ("G41", "〜が、〜／でも", "but", "高いですが、おいしいです。", "It's expensive, but it's good.", ""),
    ("G42", "〜たいです", "want to", "温泉に 行きたいです。", "I want to go to a hot spring.", "V stem + たいです"),
    ("G43", "〜ませんか", "won't you ...? (inviting)", "いっしょに 行きませんか。", "Won't you come with me?", "〜ませんか"),
    ("G44", "〜ましょう", "let's", "行きましょう。", "Let's go.", "〜ましょう"),
    ("G45", "〜ましょうか", "shall I / shall we", "手伝いましょうか。", "Shall I help?", "〜ましょうか"),
    ("G46", "〜に 行く（目的）", "go to do", "買い物に 行きます。", "I go shopping.", "〜にいく"),
    ("G47", "N が ほしいです", "want (a thing)", "新しい かさが ほしいです。", "I want a new umbrella.", ""),
    ("G48", "て形の作り方", "making the te-form", "食べる → 食べて、行く → 行って", "eat -> eat and, go -> go and", ""),
    ("G49", "〜てください", "please do", "ちょっと 待ってください。", "Please wait a moment.", "〜てください"),
    ("G50", "〜て、〜（つなぐ）", "and then (joining actions)", "朝 起きて、顔を 洗います。", "I get up and wash my face.", ""),
    ("G51", "〜てから", "after doing", "ご飯を 食べてから、出かけます。", "I go out after eating.", "〜てから"),
    ("G52", "〜ています（している最中）", "is doing", "今 お茶を 飲んでいます。", "I'm drinking tea now.", "〜ている"),
    ("G53", "〜ています（状態）", "state (live, know, be married)", "川の 近くに 住んでいます。", "I live near the river.", "〜ている"),
    ("G54", "〜てもいいです（か）", "may I / you may", "写真を 撮ってもいいですか。", "May I take a photo?", "〜てもいいです"),
    ("G55", "〜てはいけません", "must not", "ここで 泳いではいけません。", "You must not swim here.", "〜てはいけません"),
    ("G56", "ない形の作り方", "making the nai-form", "食べる → 食べない、行く → 行かない", "eat -> not eat", ""),
    ("G57", "〜ないでください", "please don't", "ここに 入らないでください。", "Please don't come in here.", "ないでください"),
    ("G58", "辞書形（ふつうの形）", "dictionary form", "毎日 歩く。", "I walk every day.", ""),
    ("G59", "〜のが 好きです", "like doing", "歌うのが 好きです。", "I like singing.", "〜のがすきです"),
    ("G60", "〜のが 上手です／下手です", "good / bad at doing", "泳ぐのが 上手です。", "I'm good at swimming.", "〜のがじょうずです|〜のがへたです"),
    ("G61", "N が できます", "can (do N)", "ギターが できます。", "I can play the guitar.", ""),
    ("G62", "〜まえに", "before", "寝るまえに、おふろに 入ります。", "I take a bath before bed.", "〜まえに"),
    ("G63", "た形の作り方", "making the ta-form", "食べる → 食べた、行く → 行った", "eat -> ate", ""),
    ("G64", "〜たあとで", "after", "食べたあとで、散歩します。", "I take a walk after eating.", ""),
    ("G65", "〜たことが あります", "have done (experience)", "温泉に 入ったことが あります。", "I have been in a hot spring.", "〜たことがある"),
    ("G66", "〜たり〜たり します", "do things like ... and ...", "歌ったり、踊ったり します。", "We sing, dance and so on.", "〜たり …〜たりする"),
    ("G67", "もう〜ました／まだ〜ていません", "already / not yet", "まだ 食べていません。", "I haven't eaten yet.", "まだ〜ていません"),
    ("G68", "N の ほうが N より", "X is more ... than Y", "川より 海の ほうが 大きいです。", "The sea is bigger than the river.", "〜のほうが〜より"),
    ("G69", "N の 中で N が いちばん", "the most ... of all", "果物の 中で りんごが いちばん 好きです。", "Of all fruit I like apples best.", "〜のなかで〜がいちばん〜"),
    ("G70", "〜く なる／〜に なる", "become", "暖かく なりました。", "It has got warm.", "〜く/ 〜になる"),
    ("G71", "〜つもりです", "plan to", "あした 山に 登るつもりです。", "I plan to climb the mountain tomorrow.", "つもりです"),
    ("G73", "〜でしょう", "probably", "あしたは 雨でしょう。", "It will probably rain tomorrow.", "でしょう"),
    ("G74", "〜んです", "explaining (it's that ...)", "頭が 痛いんです。", "It's that I have a headache.", "〜んです"),
    ("G75", "〜すぎます", "too much", "食べすぎました。", "I ate too much.", "〜すぎる"),
    ("G76", "〜ので", "because (softer)", "雨なので、行きません。", "It's raining, so I won't go.", "ので"),
    ("G77", "〜なくちゃ いけない", "have to (casual)", "もう 帰らなくちゃ いけない。", "I have to go home now.", "〜なくちゃいけない"),
    ("G78", "ふつうの話し方（だ・ない・た）", "plain style speech", "あした 行く？ ― うん、行く。", "Going tomorrow? - Yeah.", ""),
    ("G79", "いつ／どうして／どう", "when / why / how", "どうして 来なかったんですか。", "Why didn't you come?", ""),
    ("G80", "何か・だれか・どこか", "something / someone / somewhere", "何か 飲みますか。", "Will you drink something?", ""),
    ("G81", "何も・だれも〜ない", "nothing / no one", "何も 買いませんでした。", "I bought nothing.", ""),
    ("G82", "に（会う・乗る・入る）", "に with some verbs", "電車に 乗ります。", "I get on the train.", ""),
    ("G83", "を（出る・降りる・渡る）", "を for leaving / crossing a place", "橋を 渡ります。", "I cross the bridge.", ""),
    ("G84", "〜く／〜に（動詞の前）", "adverbs from adjectives", "ゆっくり、しずかに 歩いてください。", "Please walk slowly and quietly.", ""),
    ("G85", "〜だけ", "only", "一つだけ ください。", "Just one, please.", ""),
]


# Kana, taught in Kappa's Pond as items of the same lessons (docs/教材の構成.md). Voiced marks, small ya/yu/yo,
# small tsu and long vowels are taught as rules, not one character at a time.
HIRAGANA = """あ a い i う u え e お o か ka き ki く ku け ke こ ko さ sa し shi す su せ se そ so た ta ち chi つ tsu
て te と to な na に ni ぬ nu ね ne の no は ha ひ hi ふ fu へ he ほ ho ま ma み mi む mu め me も mo や ya ゆ yu よ yo
ら ra り ri る ru れ re ろ ro わ wa を wo ん n"""
KANA_RULES = [
    ("゛", "濁点（か→が、さ→ざ、た→だ、は→ば）"),
    ("゜", "半濁点（は→ぱ）"),
    ("ゃゅょ", "小さい や・ゆ・よ（き＋ゃ→きゃ）"),
    ("っ", "小さい つ：つまる音（きって）"),
    ("ー・ああ", "のばす音"),
]
KATAKANA_EXTRA = [("ティ・ファ など", "外来語の音（ティ、ファ、ウィ など）")]


def kana_rows():
    pairs = HIRAGANA.split()
    rows = []
    for script in ("hiragana", "katakana"):
        for ch, romaji in zip(pairs[::2], pairs[1::2]):
            if script == "katakana":
                ch = chr(ord(ch) + 0x60)
            rows.append({"script": script, "kind": "char", "kana": ch, "romaji": romaji, "note": ""})
        for mark, note in KANA_RULES:
            if script == "katakana":
                kata = lambda t: re.sub("[ぁ-ゖ]", lambda m: chr(ord(m[0]) + 0x60), t)
                mark = kata(mark)
                note = re.sub("（.*）", lambda m: kata(m[0]), note)  # the examples, not the explanation
                if mark.startswith("ー"):
                    mark, note = "ー", "のばす音（カタカナは ー で書く）"
            rows.append({"script": script, "kind": "rule", "kana": mark, "romaji": "", "note": note})
        if script == "hiragana":
            rows.append({"script": script, "kind": "rule", "kana": "は・へ・を", "romaji": "wa e o",
                         "note": "助詞の は・へ・を の読み方"})
    for mark, note in KATAKANA_EXTRA:
        rows.append({"script": "katakana", "kind": "rule", "kana": mark, "romaji": "", "note": note})
    for i, r in enumerate(rows, 1):
        r["id"] = f"K{i:03d}"
    return rows


def main():
    src = os.path.join(ROOT, "data", "levels", "vocab.csv")
    rows = [r for r in csv.DictReader(open(src, encoding="utf-8")) if r["jlpt"] == "5"]
    words, seen = [], set()
    for r in rows:
        key = r["jmdict_seq"] or r["lemma"]
        if key in seen:
            continue
        seen.add(key)
        lemma, reading = r["lemma"], r["reading"]
        tag = f"{lemma}_{reading}"
        written, read = FIX.get(tag) or FIX.get(lemma, (reading if r["usually_kana"] == "1" else lemma, reading))
        if tag in SKIP or lemma in SKIP:
            tier, note = "skip", SKIP.get(tag) or SKIP[lemma]
        elif tag in KNOW or lemma in KNOW:
            tier, note = "know", ""
        else:
            tier, note = "use", ""
        if lemma == "方":
            tier = "know" if reading == "かた" else "skip"
            note = "" if reading == "かた" else "比べる言い方は文法で教える（G68）"
        meaning = MEANING.get(f"{written}_{read}", r["meaning_en"])
        words.append({"written": written, "reading": read, "pos": r["pos"], "meaning_en": meaning,
                      "tier": tier, "source": "jlpt5", "note": note, "jmdict_seq": r["jmdict_seq"]})
    for written, reading, pos, meaning, tier, note in ADD:
        words.append({"written": written, "reading": reading, "pos": pos, "meaning_en": meaning,
                      "tier": tier, "source": "added", "note": note, "jmdict_seq": ""})
    for i, w in enumerate(words, 1):
        w["id"] = f"V{i:04d}"

    gsrc = {r["pattern"] for r in csv.DictReader(open(os.path.join(ROOT, "data", "levels", "grammar.csv"), encoding="utf-8")) if r["jlpt"] == "5"}
    used = set()
    grammar = []
    for i, (_, pattern, meaning, ex, ex_en, source) in enumerate(GRAMMAR, 1):
        gid = f"G{i:02d}"
        names = [s for s in source.split("|") if s]
        for n in names:
            if n not in gsrc:
                sys.exit(f"{gid}: {n} is not an N5 pattern in grammar.csv")
            used.add(n)
        grammar.append({"id": gid, "pattern": pattern, "meaning_en": meaning, "example_ja": ex, "example_en": ex_en,
                        "source": "wikibooks:" + "|".join(names) if names else "added"})
    missing = gsrc - used - set(NOT_N5)
    if missing:
        sys.exit(f"N5 patterns not placed: {sorted(missing)}")

    os.makedirs(OUT, exist_ok=True)
    cols = ["id", "written", "reading", "pos", "meaning_en", "tier", "source", "note", "jmdict_seq"]
    with open(os.path.join(OUT, "vocab.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, cols)
        w.writeheader()
        w.writerows(words)
    with open(os.path.join(OUT, "grammar.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, ["id", "pattern", "meaning_en", "example_ja", "example_en", "source"])
        w.writeheader()
        w.writerows(grammar)

    kana = kana_rows()
    with open(os.path.join(OUT, "kana.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, ["id", "script", "kind", "kana", "romaji", "note"])
        w.writeheader()
        w.writerows(kana)

    count = {t: sum(1 for w in words if w["tier"] == t) for t in ("use", "know", "skip")}
    print(f"words {len(words)}: use {count['use']}, know {count['know']}, skip {count['skip']} "
          f"(added {len(ADD)}); grammar {len(grammar)} (from the list {len(gsrc)}); kana {len(kana)}")


if __name__ == "__main__":
    main()
