"""The accent a recording should have, and where its pitch really falls."""
import csv
import re
import urllib.request
from pathlib import Path

import pyopenjtalk

ROOT = Path(__file__).resolve().parents[2]
KANJI = re.compile(r"[一-龯々]")
VOWEL = {}
for vowel, row in zip("アイウエオ", ["アカサタナハマヤラワガザダバパァャヮ", "イキシチニヒミリギジヂビピィ", "ウクスツヌフムユルグズヅブプゥュヴ", "エケセテネヘメレゲゼデベペェ", "オコソトノホモヨロヲゴゾドボポォョ"]):
    for c in row:
        VOWEL[c] = vowel


def plain(kana):
    """Kana with long vowels and small differences of writing made the same, for comparing."""
    out = ""
    for c in re.sub(r"[^ァ-ヺー]", "", kana.replace("ヲ", "オ").replace("ヂ", "ジ").replace("ヅ", "ズ")):
        v = VOWEL.get(out[-1]) if out else None
        if c == "ー" and v:
            c = v
        if (c, v) in (("ウ", "オ"), ("イ", "エ")):
            c = v
        out += c
    return out


def nodes(text):
    return [n for n in pyopenjtalk.run_frontend(text)]


def morae(pron):
    return re.findall(r".[ァィゥェォャュョヮ]?", pron.replace("’", ""))


def root(n, m):
    """The morae of a verb's or adjective's dictionary form."""
    if n["pos"] not in ("動詞", "形容詞") or n["string"] == n["orig"]:
        return m
    whole = pyopenjtalk.run_frontend(n["orig"])
    return [c for w in whole for c in morae(w["pron"])]


def phrases(text, raw=False):
    """[{ t, m, acc, w: [{ s: written, m: morae, pos }] }], as Open JTalk reads the text."""
    out = []
    for n in nodes(text):
        if n["mora_size"] == 0:
            if out and out[-1]:
                out[-1]["end"] = True
            out.append(None)
            continue
        m = morae(n["pron"])
        word = {"s": n["string"], "m": m, "pos": n["pos"], "base": n["orig"], "root": root(n, m)}
        if n["chain_flag"] == 1 and out and out[-1]:
            out[-1]["m"] += m
            out[-1]["t"] += n["string"]
            out[-1]["w"].append(word)
        else:
            out.append({"t": n["string"], "m": list(m), "acc": n["acc"], "w": [word]})
    return [p if raw else fix(p) for p in out if p]


# Where Open JTalk is wrong (the accent dictionaries, NHK and 新明解, say otherwise), or more than one is said:
# whole phrases, then words that a phrase starts with (0: flat).
PHRASES = {"そうです": [1], "そうですか": [1], "そうですね": [1], "日本の": [0], "何も": [0, 1], "おやすみなさい": [0, 6]}
WORDS = {
    "お菓子": [2], "お酒": [0], "お皿": [0], "お弁当": [0], "お祭り": [0], "お風呂": [2], "お寺": [0], "お宅": [0], "休み": [3],
    "上": [0, 2], "下": [0, 2], "人": [0, 2], "茶屋": [0], "自転車": [2, 0], "午前": [1, 0], "午後": [1, 0], "何時": [1], "なんじ": [1],
    "ぶどう": [0], "電車": [0, 1], "美術館": [2, 3], "ゆうべ": [3, 0], "昨夜": [3, 0], "アクセサリー": [1, 3], "二つ": [3], "八つ": [3], "飲まない": [2], "読まない": [2],
    "出": [1], "出た": [1], "出て": [1], "毎日": [1], "毎晩": [1, 0], "所": [0, 3], "はなちゃん": [1, 0], "日": [0, 1], "いちばん": [0, 2], "一番": [0, 2], "一回": [3, 0],
    "撮ったり": [1], "撮って": [1], "撮った": [1], "高校生": [3, 4], "留学生": [3, 4], "ハンカチ": [0, 2, 3], "さ来月": [2, 0],
    "食べたり": [1, 2], "食べて": [1, 2], "食べた": [1, 2], "入らない": [3], "ポケット": [2, 1], "レストラン": [1, 2, 3], "一個": [1],
    "お見舞い": [0], "おつり": [0], "お席": [0], "お庭": [0], "お大事": [0], "お友達": [0], "お台所": [0], "おてあらい": [3], "おさら": [0], "おべんとう": [0],
    "しよう": [2], "移ろう": [3], "待とう": [2], "起きよう": [3], "待たせて": [2, 3], "入ったり": [1], "もたれる": [3], "七時": [2], "しちじ": [2], "行くなら": [0, 3],
    "しつれい": [2, 0], "失礼": [2, 0], "きって": [0], "切手": [0], "これ": [0], "それ": [0], "あれ": [0], "ここ": [0], "そこ": [0], "あそこ": [0], "すみません": [4], "あさって": [2], "明後日": [2], "誰も": [0, 1], "とうとう": [1, 0], "そう": [0, 1], "いいえ": [0, 2, 3], "まち": [2], "町": [2],
}  # fmt: skip
NAMES = ("アマビエ", "猫又", "座敷", "一反", "人魚", "獏", "提灯")  # (made up or rare: any)
FLAT_ENDS = {"です": 1, "でし": 1, "だっ": 1, "だ": 0, "じゃ": 2}


# A dictionary of accents (kanjium, 124,000 words; CC BY-SA), kept outside the repository. Where Open JTalk and it do not
# agree, a noun goes by the dictionary, and a verb or adjective is not judged.
ACCENTS = Path.home() / ".cache/speech-check/accents.txt"


def dictionary():
    if not ACCENTS.exists():
        ACCENTS.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve("https://raw.githubusercontent.com/mifunetoshiro/kanjium/master/data/source_files/raw/accents.txt", ACCENTS)
    by_word, by_sound = {}, {}
    for line in open(ACCENTS, encoding="utf-8"):
        word, sound, acc = [*line.rstrip("\n").split("\t"), "", ""][:3]
        kana = plain("".join(chr(ord(c) + 96) if "ぁ" <= c <= "ゖ" else c for c in sound or word))
        found = [int(a) for a in re.findall(r"\d+", acc)]
        by_word.setdefault((word, kana), []).extend(found)
        by_sound.setdefault(kana, []).extend(found)
    return by_word, by_sound


BY_WORD, BY_SOUND = dictionary()


def known(words):
    """What the dictionary has for the start of a phrase: (how many of its words, accents), the longest found."""
    for k in range(len(words), 0, -1):
        head, kana = "".join(w["s"] for w in words[:k]), plain("".join(c for w in words[:k] for c in w["m"]))
        found = BY_WORD.get((head, kana)) or (BY_SOUND.get(kana) if not KANJI.search(head) and len(words[0]["m"]) > 1 else None)
        if found and (k == 1 or all(w["pos"] not in ("助詞", "助動詞") for w in words[1:k])):
            return k, list(dict.fromkeys(found))
    return 0, []


def unsure(p):
    """A phrase whose accent Open JTalk cannot be trusted with."""
    words = p["w"]
    text = p["t"]
    number = words[0]["s"] in "〇一二三四五六七八九十百千万何数" and len(words) > 1 and words[1]["pos"] == "名詞"
    verb = words[0]["pos"] == "動詞" and re.search("な[いくけ]|たが|ませ|られ|させ", text)
    after = any(a["pos"] == "助詞" and (b["pos"] in ("名詞", "動詞", "形容詞") or b["s"] == "あり") and b["s"] not in ("の", "ん") for a, b in zip(words, words[1:]))
    two = len(words) > 1 and words[0]["pos"] in ("形容詞", "副詞", "名詞") and words[1]["pos"] == "動詞" and words[1]["s"] not in ("し", "する")
    return number or verb or after or two or text.startswith((*NAMES, "役に")) or "じゃない" in text or "ばかり" in text or "おねがい" in text or "お願い" in text or "的" in text or "円" in text


def fix(p):
    """ok: the accents that are right for a phrase, the usual one first."""
    ok, n = [p["acc"]], len(p["m"])
    word, tail = p["w"][0], p["w"][1:]
    for k in range(len(p["w"]), 0, -1):
        head = "".join(w["s"] for w in p["w"][:k])
        if head in WORDS:
            word = {"s": head, "m": [c for w in p["w"][:k] for c in w["m"]], "pos": word["pos"]}
            tail = p["w"][k:]
            break
    if p["t"] in PHRASES:
        ok = PHRASES[p["t"]]
    elif word["s"] in WORDS:
        size, rest = len(word["m"]), "".join(w["s"] for w in tail)
        end = next((k for t, k in FLAT_ENDS.items() if rest.startswith(t)), 0)
        ok = [a or (size + end if end else 0) for a in WORDS[word["s"]]]
    elif unsure(p):
        ok = [p["acc"], *range(n)]  # (said in more than one way, or two phrases in one)
    elif word["pos"] in ("動詞", "形容詞"):
        # (the accent moves with the form: only whether there is one can be compared)
        found = known([{**word, "s": word["base"], "m": word["root"]}])[1]
        if found and (0 in found) != (p["acc"] == 0) and not re.search("ます|まし|ませ|たい|ない|らし|です|でし", p["t"]):
            ok = [*(a for a in range(1, n)), 0] if len(found) > 1 or 0 not in found else [0, p["acc"], *range(1, n)]
    else:
        k, found = known(p["w"])
        if k:
            size, rest = sum(len(w["m"]) for w in p["w"][:k]), "".join(w["s"] for w in p["w"][k:])
            if k == len(p["w"]) or p["w"][k]["pos"] in ("助詞", "助動詞", "記号") or rest.startswith(("さん", "だ", "で", "じゃ")):
                end = next((e for t, e in FLAT_ENDS.items() if rest.startswith(t)), 0)
                ok = [a or (size + end if end else 0) for a in found if a <= size]
                ok = sorted(ok, key=lambda a: a != p["acc"]) or [p["acc"]]
        elif word["s"] in ("お", "ご", "御"):
            ok = [p["acc"], *range(n)]  # (a word made polite may change its accent)
    polite = next((k for k, w in enumerate(p["w"]) if k and w["s"] in ("ます", "まし", "ませ", "ましょ") and p["w"][k - 1]["pos"] in ("動詞", "助動詞")), None)
    if polite:
        at = sum(len(w["m"]) for w in p["w"][:polite])
        ok = ([*ok, *range(1, n)] if unsure(p) else []) or [at + (2 if p["w"][polite]["s"] in ("ませ", "ましょ") else 1)]  # (デマ＼ス, whatever the verb)
    would = next((k for k, w in enumerate(p["w"]) if k and w["s"] in ("う", "よう") and w["pos"] == "助動詞" and p["w"][k - 1]["pos"] == "動詞"), None)
    if would and not unsure(p):
        ok = [sum(len(w["m"]) for w in p["w"][: would + 1]) - 1]  # (アオ＼ー, デヨ＼ー, ツカオ＼ー, whatever the verb)
    if word["pos"] == "形容詞" and p["acc"] in (0, len(word["m"]), len(word["m"]) + 1):
        ok = [*ok, len(word["m"]) - 1]  # (赤い, 甘い: flat, or before the い, as many say now)
    if p["acc"] == 0 and re.search("(ても|でも|ては|では|には|とは|への|より|からは|までは)$", p["t"]):
        ok = [*ok, n - 1]  # (a flat word falls before the last particle of two: 置いて＼も)
    small = next((k for k, w in enumerate(p["w"]) if k and re.match("まで|など|より|ぐらい|くらい|なの|でも|ばかり|だけ", "".join(q["s"] for q in p["w"][k:]))), None)
    if small and 0 in ok:
        at = sum(len(w["m"]) for w in p["w"][:small])
        ok = [*ok, at + 1, at + 2]  # (公園ま＼で, 野菜な＼ど: these have an accent of their own after a flat word)
    if small and "らい" in p["t"]:
        ok = [*ok, *range(1, n)]
    if tail and tail[0]["s"] == "じゃ" and p["acc"] in (0, len(word["m"])):
        ok = [*ok, len(word["m"]) + 1, len(word["m"]) + 2]
    if tail and tail[0]["s"] == "の" and len(word["m"]) >= 2 and max(ok) >= len(word["m"]) - (word["m"][-1] in "ーンイ"):
        ok = [*ok, 0]  # (an accent at the end of a word goes before の)
    p["ok"] = list(dict.fromkeys(ok))
    return p




def written():
    """reading (hiragana) -> the kanji it is written with, over the lesson words and the word lists."""
    out = {}
    for f in ["content/syllabus/n5/vocab.csv", "content/syllabus/n4/vocab.csv"]:
        path = ROOT / f
        if path.exists():
            for r in csv.DictReader(open(path)):
                if KANJI.search(r["written"]):
                    out.setdefault(r["reading"], []).append(r["written"])
    out |= {k: [v] for k, v in BY_HAND.items()}
    return {k: list(dict.fromkeys(v)) for k, v in out.items() if k not in LEFT}


# Kana that is more often a small word than the one the kanji would say.
LEFT = set("さん くん ちゃん いる ある する なる くる できる いい とき こと もの ところ ため ください ほど くらい まで など だけ いう みる おく そう よう ほう かた うち なか あと まえ くれる もらう あげる しまう いく という つもり はず わけ もう まだ また どう ここ そこ どこ これ それ どれ まち いけ あき はれ".split())
# Words the lessons write in kana, whose accent the voice gets from the kanji.
BY_HAND = {"よる": "夜", "ひる": "昼", "たぬき": "狸", "きつね": "狐", "かっぱ": "河童", "てんぐ": "天狗", "もも": "桃", "まめ": "豆", "ゆき": "雪", "みかん": "蜜柑", "きって": "切手", "とけい": "時計", "やま": "山", "いえ": "家", "うみ": "海", "ばんごう": "番号", "いくら": "幾ら", "りんご": "林檎", "ちゃわん": "茶碗", "めがね": "眼鏡", "おまわりさん": "お巡りさん"}


# Words the voices read another way when they are in kanji (町 as ちょう, 何時 as いつ, 辛い as つらい): they stay in kana.
MISREAD = re.compile("辛|何時|町|角|城|宝|布|反る|粗|印|端|米|月|昼飯|店|点|辺|表")


def in_kanji(text):
    """The text with words written in kana put in kanji, where only one word is read so."""
    out, at = "", 0
    for p in phrases(text, raw=True):
        for w in p["w"]:
            i = text.find(w["s"], at)
            if i < 0:
                continue
            k = WRITTEN.get(w["s"], [])
            put = k[0] if len(k) == 1 and "〜" not in k[0] and len(w["m"]) > 1 and not MISREAD.search(k[0]) else w["s"]
            out += text[at:i] + put
            at = i + len(w["s"])
    return out + text[at:]


def whole(text, said):
    """One phrase for a word on its own that Open JTalk takes to pieces (おに as お and に, 高等学校 as 高等 and 学校)."""
    m = [c for p in said for c in p["m"]]
    first = said[0]["w"][0] if said else None
    if len(m) < 2 or text in WORDS or text in PHRASES or len(first["m"]) == len(m) or (len(text) > 1 and re.match("[〇一二三四五六七八九十百千万何数]", text) and first["pos"] == "名詞") or first["pos"] in ("動詞", "形容詞"):
        return None
    kana = plain("".join(m))
    found = BY_WORD.get((in_kanji(text), kana)) or BY_WORD.get((text, kana))
    if not found and not KANJI.search(text) and (len(said) > 1 or len(first["m"]) == 1 or first["pos"] in ("フィラー", "感動詞", "接頭詞")):
        found = BY_SOUND.get(kana)
    ok = list(dict.fromkeys(0 if a == len(m) else a for a in found or [] if a <= len(m)))
    return [{"t": text, "m": m, "acc": ok[0], "w": [{"s": text, "m": m, "pos": "名詞", "base": text, "root": m}], "ok": ok}] if ok else None


def expected(text, say):
    """The phrases to expect: from the text as written if it is read as `say` is, as kanji tell words apart."""
    a = phrases(say)
    text = text.split("・")[0]
    one = whole(text, a)
    if one:
        return one
    for t in dict.fromkeys([in_kanji(text), text, in_kanji(say)]):
        if t != say:
            b = phrases(t)
            if plain("".join("".join(p["m"]) for p in b)) == plain("".join("".join(p["m"]) for p in a)) and sum(len(p["m"]) for p in b) == sum(len(p["m"]) for p in a):
                return b
    return a


WRITTEN = written()
