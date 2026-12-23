"""Builds the N4 teaching inventory (content/syllabus/n4/vocab.csv and grammar.csv).

Works like build_n5.py: starts from the N4 words in data/levels/vocab.csv and applies the decisions written below
(one row per word, the spelling and reading a learner should meet, and a tier for each word):

  use   = taught to be used (the learner meets it 15-20 times; docs/教材の構成.md)
  know  = taught to be understood when read or heard (fewer meetings, never required in answers)
  skip  = not taught in N4 (old, already taught in N5, taught as grammar, or the same word as another row)

Codes do not overlap N5 (word pictures are named by code, apps/web/public/words/<code>.webp, for every rank):
words are V1001..., grammar G101.... The places (n4/places.txt) and the grammar check in the app come later
(docs/計画.md content-4 and app-9).

Run:  python3 -I tools/syllabus/build_n4.py   (from the repository root)
The inputs are CC BY-SA 4.0 (see data/levels/SOURCES.md), so the outputs are too.
"""

import csv
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "content", "syllabus", "n4")
FIRST_WORD = 1001
FIRST_GRAMMAR = 101

# lemma (or lemma_reading, checked first) -> (written form, reading). Old or rare spellings, and wrong readings.
FIX = {
    "集る": ("集まる", "あつまる"),
    "上る_あがる": ("上がる", "あがる"),
    "落る": ("落ちる", "おちる"),
    "起す": ("起こす", "おこす"),
    "落す": ("落とす", "おとす"),
    "決る": ("決まる", "きまる"),
    "楽む": ("楽しむ", "たのしむ"),
    "下る_さがる": ("下がる", "さがる"),
    "上手い": ("うまい", "うまい"),
    "斯う": ("こう", "こう"),
    "先_さっき": ("さっき", "さっき"),
    "塵": ("ごみ", "ごみ"),
    "呉れる": ("くれる", "くれる"),
    "然る": ("叱る", "しかる"),
    "為": ("ため", "ため"),
    "程": ("ほど", "ほど"),
    "中々": ("なかなか", "なかなか"),
    "大抵": ("たいてい", "たいてい"),
    "大体": ("だいたい", "だいたい"),
    "大分": ("だいぶ", "だいぶ"),
    "到頭": ("とうとう", "とうとう"),
    "先ず": ("まず", "まず"),
    "葡萄": ("ぶどう", "ぶどう"),
    "髭": ("ひげ", "ひげ"),
    "凄い": ("すごい", "すごい"),
    "木綿": ("木綿", "もめん"),
    "昼間": ("昼間", "ひるま"),
    "君_くん": ("〜君", "くん"),
    "内": ("うち", "うち"),
    "止める_やめる": ("やめる", "やめる"),
    "無くなる": ("なくなる", "なくなる"),
    "おかげ": ("おかげ", "おかげ"),
    "おかしい": ("おかしい", "おかしい"),
    "いじめる": ("いじめる", "いじめる"),
    "きっと": ("きっと", "きっと"),
    "ずいぶん": ("ずいぶん", "ずいぶん"),
    "しっかり": ("しっかり", "しっかり"),
    "しばらく": ("しばらく", "しばらく"),
}

# Written form -> fields to replace (pos, meaning_en, jmdict_seq). For rows whose word FIX replaces (然る is
# another word; 叱る takes its place, so its part of speech, meaning and dictionary number change too), and for
# meanings that must show the direction of giving (G117) or the part of speech the lessons practice.
OVERRIDE = {
    "叱る": {"pos": "verb", "meaning_en": "to scold", "jmdict_seq": ""},
    "くれる": {"meaning_en": "to give (to me or someone in my group)"},
    "くださる": {"meaning_en": "(respectful) to give (to me or someone in my group)"},
    "差し上げる": {"meaning_en": "(humble) to give (to someone)"},
    "あいさつ": {"meaning_en": "greeting"},
    "なかなか": {"pos": "adverb"},
    "届ける": {"meaning_en": "to deliver"},
    # American spelling (docs/教材の書き方.md, 3 節)
    "味": {"meaning_en": "flavor"},
    "近所": {"meaning_en": "neighborhood"},
    "港": {"meaning_en": "harbor"},
    "入院": {"meaning_en": "hospital admission"},
    "君": {"meaning_en": "you (informal, to a friend or someone younger)"},
}

# Not taught in N4.
SKIP = {
    "看護婦": "古い（今は看護師）",
    "ワープロ": "古い",
    "タイプ": "古い（タイプライター）",
    "電報": "古い",
    "ステレオ": "古い",
    "ファックス": "古い",
    "ご座います": "ございますと同じ（N5 で教えた）",
    "ございます": "N5 で教えた（ありがとうございます など）",
    "積もり": "文法で教えた（N5 の G71 つもりです）",
    "筈": "文法で教える（〜はずです）",
    "都": "東京都の と。町の教材では使わない",
    "舟": "N5 の 船 と同じ（ふね）",
    "神社": "N5 で教えた",
    "店員": "N5 で教えた",
    "寺": "N5 で教えた（お寺）",
    "そう": "N5 で教えた",
    "掏摸": "どろぼう で足りる",
    "赤ん坊": "あかちゃん と同じ（あかちゃんを教える）",
    "高等学校": "高校 と同じ（高校を教える）",
    "尋ねる": "訪ねる と同じ読み。聞く で足りる",
}

# Taught to be understood, not used: respect and humble verbs (understood when someone else uses them), formal
# and school-subject words, and modern things the towns do not show (docs/世界観.md: 和の田舎町).
KNOW = set("""
いらっしゃる おいでになる おっしゃる 召し上がる ごらんになる なさる ご存じ 致す 参る 申す 申し上げる 伺う 拝見 承知
医学 科学 経済 政治 法律 産業 工業 生産 貿易 輸出 輸入 国際 社会 文学 講義 講堂 公務員 課長 部長 社長 校長
新聞社 研究室 会議室 事務所 市民 人口 割合 以下 以内 戦争 地理 数学 教育 技術 教会 西洋 市 時代 研究 会議 放送
翻訳 経験 規則 関係 原因 理由 場合 文法 発音 復習 予習 試験 出席 卒業 入学 講義 下宿
コンピュータ パソコン ソフト ガソリン ガソリンスタンド オートバイ エスカレーター ビル スクリーン レジ チェック
テキスト リポート アナウンサー 駐車場 空港 飛行場 アルコール アクセサリー ハンドバッグ パート アルバイト
アジア アフリカ アメリカ 汽車 電灯 暖房 冷房 水道 ガス 交通 事故 泥棒 警察 注射 地震 火事 台風
赤ん坊 お嬢さん 御主人 家内 夫 妻 息子 娘 祖父 祖母 君 僕 彼ら
""".split())


# Grammar teaching points: (pattern, meaning, example, example_en, source pattern(s) in grammar.csv or "").
# The order is a first draft; the places (content-4) decide the real order. N4 travels (docs/世界観.md): plans,
# experiences, giving and receiving, and polite speech come first.
NOT_N4 = {"〜させられる": "N3 で教える（使役受け身）"}

GRAMMAR = [
    ("〜ほうがいい（〜たほうがいい／〜ないほうがいい）", "had better", "早く 寝たほうがいいですよ。", "You'd better go to bed early.", ""),
    ("意向形（〜よう／〜おう）", "let's (plain)", "一緒に 行こう。", "Let's go together.", "〜よう|〜おう"),
    ("〜ようと思っています", "be thinking of doing", "来年、日本に 住もうと 思っています。", "I'm thinking of living in Japan next year.", ""),
    ("〜予定です", "be scheduled to", "九時に 出発する予定です。", "We're scheduled to leave at 9.", ""),
    ("〜ことにする", "decide to", "毎朝 歩くことにしました。", "I decided to walk every morning.", "〜ことにする"),
    ("〜ことになる", "it has been decided that", "来月 引っ越すことになりました。", "It's been decided that I'll move next month.", ""),
    ("〜とき", "when", "子供のとき、よく 川で 泳ぎました。", "When I was a child, I often swam in the river.", ""),
    ("〜ながら", "while (doing two things)", "音楽を 聞きながら 歩きます。", "I walk while listening to music.", "〜ながら"),
    ("〜ているあいだに", "while (something else happens)", "寝ているあいだに 雪が 降りました。", "It snowed while I was asleep.", "〜ているあいだに,〜"),
    ("〜までに", "by (a time)", "五時までに 帰ります。", "I'll be back by 5.", ""),
    ("可能形（〜られる／〜える）", "can (potential form)", "漢字が 少し 読めます。", "I can read a little kanji.", ""),
    ("〜ことができる", "can (do)", "ここで 泳ぐことが できます。", "You can swim here.", ""),
    ("見える／聞こえる", "can be seen / heard", "山が 見えます。", "I can see the mountain.", ""),
    ("〜ようになる", "come to (be able to)", "日本語が 話せるようになりました。", "I've become able to speak Japanese.", ""),
    ("〜ようにする", "make a point of", "毎日 野菜を 食べるようにしています。", "I make a point of eating vegetables every day.", ""),
    ("〜く／〜にする", "make (something) ...", "部屋を きれいにしました。", "I made the room clean.", "〜く/ 〜にする"),
    ("あげる・くれる・もらう（物）", "give / receive (things)", "友達が 本を くれました。", "My friend gave me a book.", ""),
    ("〜てあげる", "do for someone", "妹に 本を 読んであげました。", "I read a book to my little sister.", "〜てあげる"),
    ("〜てくれる", "someone does for me", "友達が 駅まで 送ってくれました。", "My friend took me to the station.", "〜てくれる"),
    ("〜てもらう", "have someone do for me", "医者に 見てもらいました。", "I had the doctor look at me.", "〜てもらう"),
    ("〜てくれてありがとう", "thank you for doing", "手伝ってくれて ありがとう。", "Thanks for helping.", "〜てくれてありがとう"),
    ("〜ていただけませんか", "could you please", "写真を 撮っていただけませんか。", "Could you please take a photo?", "〜ていただけませんか"),
    ("〜てほしい", "want someone to do", "もっと ゆっくり 話してほしいです。", "I want you to speak more slowly.", "〜てほしい"),
    ("〜てみる", "try doing", "この お茶を 飲んでみてください。", "Please try this tea.", "てみる"),
    ("〜ておく", "do in advance", "切符を 買っておきます。", "I'll buy the tickets in advance.", "〜ておく"),
    ("〜てある", "has been done (and stays)", "窓が 開けてあります。", "The window has been left open.", "〜てある"),
    ("〜てしまう", "end up doing / finish", "傘を 忘れてしまいました。", "I went and forgot my umbrella.", "〜てしまう"),
    ("自動詞と他動詞（開く／開ける）", "intransitive and transitive verbs", "ドアが 開きました。ドアを 開けました。", "The door opened. I opened the door.", ""),
    ("〜ている（結果の状態）", "state after a change", "電気が ついています。", "The light is on.", ""),
    ("〜たら", "if / when (conditional)", "駅に 着いたら、電話してください。", "Call me when you get to the station.", "〜たら"),
    ("〜ば／〜れば", "if", "急げば、間に合います。", "If you hurry, you'll make it.", "〜ば/〜れば"),
    ("〜と（いつも そうなる）", "whenever / if (then always)", "春に なると、花が 咲きます。", "When spring comes, the flowers bloom.", "Dictionary form+と"),
    ("〜なら", "if (it's the case that)", "温泉に 行くなら、この 町が いいですよ。", "If you're going to a hot spring, this town is good.", "なら"),
    ("〜ても", "even if", "雨が 降っても、行きます。", "Even if it rains, I'll go.", "〜ても"),
    ("〜たらどうですか", "why don't you", "少し 休んだらどうですか。", "Why don't you rest a little?", "〜たらどうですか"),
    ("〜ばよかった", "I wish I had", "もっと 早く 来ればよかった。", "I wish I'd come earlier.", "〜ばよかった"),
    ("〜てよかった", "I'm glad that", "みんなに 会えてよかったです。", "I'm glad I could meet everyone.", "〜てよかった"),
    ("〜といいです（ね）", "I hope", "あした 晴れるといいですね。", "I hope it's sunny tomorrow.", "〜といいです"),
    ("〜なくてもいい", "don't have to", "靴を 脱がなくてもいいです。", "You don't have to take off your shoes.", "〜なくてもいい"),
    ("〜なければならない", "must", "九時までに 着かなければなりません。", "We must arrive by 9.", ""),
    ("〜ないで（〜する）", "without doing / don't", "朝ご飯を 食べないで 出かけました。", "I went out without eating breakfast.", "〜ないで"),
    ("〜なさい", "do (an order)", "早く 寝なさい。", "Go to bed early.", "〜なさい"),
    ("〜し、〜し", "and also (listing reasons)", "安いし、おいしいし、この 店が 好きです。", "It's cheap and tasty, so I like this shop.", "〜し"),
    ("〜のに", "even though", "約束したのに、来ませんでした。", "Even though we promised, they didn't come.", "のに"),
    ("〜かもしれない", "might", "あしたは 雪が 降るかもしれません。", "It might snow tomorrow.", "〜かもしれない"),
    ("〜はずです", "should be (expected)", "バスは もうすぐ 来るはずです。", "The bus should come soon.", "〜はずです"),
    ("〜そうです（様子）", "looks like", "この ケーキは おいしそうです。", "This cake looks delicious.", "そうです|〜そうです"),
    ("〜そうです（伝聞）", "I hear that", "天気予報に よると、あしたは 雨だそうです。", "According to the forecast, it'll rain tomorrow.", ""),
    ("〜ようです／〜みたい", "it seems", "誰も いないみたいです。", "It seems nobody is here.", "〜みたい"),
    ("〜のような N／〜のように", "like (a)", "雪のように 白い 花", "a flower as white as snow", "〜のような|〜のように"),
    ("〜がる", "(someone else) seems to want / feel", "妹が 猫を ほしがっています。", "My sister wants a cat.", "〜がる"),
    ("〜やすい／〜にくい", "easy / hard to do", "この 道は 歩きやすいです。", "This road is easy to walk on.", "〜やすい|〜にくい"),
    ("〜かた（〜方）", "how to do", "この 字の 書き方を 教えてください。", "Please teach me how to write this character.", ""),
    ("〜という N", "an N called", "「かっぱ淵」という 町を 知っていますか。", "Do you know a town called Kappa's Pond?", "〜という〜"),
    ("〜か（どうか）", "whether", "あした 来るか どうか わかりません。", "I don't know whether they'll come tomorrow.", "〜かどうか"),
    ("疑問詞＋か（文の中の質問）", "embedded questions", "駅が どこに あるか 教えてください。", "Please tell me where the station is.", ""),
    ("〜こと／〜の（名詞にする）", "turning a verb into a noun", "趣味は 写真を 撮ることです。", "My hobby is taking photos.", ""),
    ("〜しか…ない（限定）", "only (with a negative)", "お金が 百円しか ありません。", "I only have 100 yen.", "しかない"),
    ("数＋も", "as many as", "三時間も 待ちました。", "I waited as long as three hours.", "Number+も"),
    ("期間＋に＋回数", "times per (period)", "一週間に 二回 温泉に 入ります。", "I go in the hot spring twice a week.", "(period)に(frequency)"),
    ("〜がほしい（ふつうの形）", "want (plain)", "新しい 靴が ほしい。", "I want new shoes.", "〜がほしい"),
    ("受け身（〜られる）", "passive", "先生に ほめられました。", "I was praised by the teacher.", "〜られる"),
    ("使役（〜させる）", "make / let (someone) do", "子供に 野菜を 食べさせます。", "I make the children eat vegetables.", "〜させる"),
    ("〜てすみません", "sorry for doing", "遅れて すみません。", "Sorry I'm late.", "〜てすみません"),
    ("尊敬語（いらっしゃる・お〜になる）", "respectful speech", "先生は もう お帰りになりました。", "The teacher has already gone home.", ""),
    ("謙譲語（参る・お〜する）", "humble speech", "お荷物を お持ちします。", "Let me carry your luggage.", ""),
    ("〜ために（目的）", "in order to", "温泉に 入るために、この 町に 来ました。", "I came to this town to go in the hot spring.", ""),
    ("〜と言っていました（伝言）", "said that (passing on a message)", "きつねさんが、たぬきさんは あした 来ると 言っていました。", "Kitsune said Tanuki would come tomorrow.", ""),
    # 2026-12-20：よく使われる N4 の文法の一覧と比べて抜けていた形を足した（ユーザーが決めた。番号を変えないように最後に足す）。
    ("〜ていく／〜てくる", "go on doing / have been doing (change over time)", "だんだん 寒く なってきました。", "It's been getting colder.", ""),
    ("〜はじめる・〜だす／〜おわる／〜つづける", "start / finish / keep doing", "雨が 降りだしました。", "It started to rain.", ""),
    ("〜ばかり（〜てばかり）", "nothing but; only", "弟は ゲームばかり しています。", "My brother does nothing but play games.", ""),
    ("〜まま", "as it is; leaving (something) as is", "窓を 開けたまま 寝ました。", "I slept with the window left open.", ""),
    ("〜ところです（〜るところ・〜ているところ・〜たところ）", "about to / in the middle of / just did", "今、駅に 着いたところです。", "I've just arrived at the station.", ""),
    ("〜らしい", "apparently; I hear", "あの 店は 来月 閉まるらしいです。", "Apparently that shop is closing next month.", ""),
    ("〜ようとする", "try to; be about to", "寝ようとしましたが、眠れませんでした。", "I tried to sleep, but I couldn't.", ""),
    ("〜ことがある（ときどき）", "sometimes (do)", "朝 ご飯を 食べないことが あります。", "Sometimes I don't eat breakfast.", ""),
    ("〜ように言う／頼む", "tell / ask (someone) to do", "先生は 学生に 早く 来るように 言いました。", "The teacher told the students to come early.", ""),
    ("〜必要がある", "need to", "予約する 必要が あります。", "You need to make a reservation.", ""),
    ("〜かな／〜かしら", "I wonder", "あした 晴れるかな。", "I wonder if it'll be sunny tomorrow.", ""),
]


def main():
    src = os.path.join(ROOT, "data", "levels", "vocab.csv")
    rows = [r for r in csv.DictReader(open(src, encoding="utf-8")) if r["jlpt"] == "4"]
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
        elif tag in KNOW or lemma in KNOW or written in KNOW:
            tier, note = "know", ""
        else:
            tier, note = "use", ""
        word = {"written": written, "reading": read, "pos": r["pos"], "meaning_en": r["meaning_en"],
                "tier": tier, "source": "jlpt4", "note": note, "jmdict_seq": r["jmdict_seq"]}
        word.update(OVERRIDE.get(written, {}))
        words.append(word)
    for written in OVERRIDE:
        if sum(1 for w in words if w["written"] == written) != 1:
            sys.exit(f"OVERRIDE {written}: not exactly one row")
    if any(w["written"] == "叱る" and (w["pos"] != "verb" or w["jmdict_seq"]) for w in words):
        sys.exit("叱る must be a verb with no dictionary number until it is checked")
    for i, w in enumerate(words, FIRST_WORD):
        w["id"] = f"V{i:04d}"

    gsrc = {r["pattern"] for r in csv.DictReader(open(os.path.join(ROOT, "data", "levels", "grammar.csv"), encoding="utf-8")) if r["jlpt"] == "4"}
    used = set()
    grammar = []
    for i, (pattern, meaning, ex, ex_en, source) in enumerate(GRAMMAR, FIRST_GRAMMAR):
        gid = f"G{i}"
        names = [s for s in source.split("|") if s]
        for n in names:
            if n not in gsrc:
                sys.exit(f"{gid}: {n} is not an N4 pattern in grammar.csv")
            used.add(n)
        grammar.append({"id": gid, "pattern": pattern, "meaning_en": meaning, "example_ja": ex, "example_en": ex_en,
                        "source": "wikibooks:" + "|".join(names) if names else "added"})
    missing = gsrc - used - set(NOT_N4)
    if missing:
        sys.exit(f"N4 patterns not placed: {sorted(missing)}")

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

    count = {t: sum(1 for w in words if w["tier"] == t) for t in ("use", "know", "skip")}
    print(f"words {len(words)}: use {count['use']}, know {count['know']}, skip {count['skip']}; "
          f"grammar {len(grammar)} (from the list {len(gsrc)}, not in N4 {len(NOT_N4)})")


if __name__ == "__main__":
    main()
