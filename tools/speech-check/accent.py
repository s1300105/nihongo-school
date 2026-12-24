"""The accent a recording should have, and where its pitch really falls."""
import csv
import re
from pathlib import Path

import pyopenjtalk

ROOT = Path(__file__).resolve().parents[2]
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
        word = {"s": n["string"], "m": m, "pos": n["pos"]}
        if n["chain_flag"] == 1 and out and out[-1]:
            out[-1]["m"] += m
            out[-1]["t"] += n["string"]
            out[-1]["w"].append(word)
        else:
            out.append({"t": n["string"], "m": list(m), "acc": n["acc"], "w": [word]})
    return [p if raw else fix(p) for p in out if p]


# Where Open JTalk is wrong (the accent dictionaries of NHK and 新明解 say otherwise): the start of a phrase, its accent.
# (more than one: each is said)
KNOWN = {
    "そうです": [1],
    "そうですか": [1],
    "そうですね": [1],
    "そう": [0, 1],
    "日本の": [0],
    "おやすみなさい": [0, 6],
    "いいえ": [0, 2, 3],
    "人": [0, 2],
}


def fix(p):
    p["ok"] = KNOWN.get(p["t"], [p["acc"]])
    if p["t"].startswith("人"):
        p["ok"] = [p["acc"], 2]
    return p


KANJI = re.compile(r"[一-龯々]")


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
LEFT = set("さん くん ちゃん いる ある する なる くる できる いい とき こと もの ところ ため ください ほど くらい まで など だけ いう みる おく そう よう ほう かた うち なか あと まえ くれる もらう あげる しまう いく という つもり はず わけ もう まだ また どう ここ そこ どこ これ それ どれ まち いけ".split())
# Words the lessons write in kana, whose accent the voice gets from the kanji.
BY_HAND = {"たぬき": "狸", "きつね": "狐", "かっぱ": "河童", "てんぐ": "天狗", "もも": "桃", "まめ": "豆", "ゆき": "雪", "みかん": "蜜柑", "きって": "切手", "とけい": "時計", "やま": "山", "いえ": "家", "うみ": "海", "ばんごう": "番号"}


def in_kanji(text):
    """The text with words written in kana put in kanji, where only one word is read so."""
    out, at = "", 0
    for p in phrases(text, raw=True):
        for w in p["w"]:
            i = text.find(w["s"], at)
            if i < 0:
                continue
            k = WRITTEN.get(w["s"], [])
            put = k[0] if len(k) == 1 and "〜" not in k[0] and len(w["m"]) > 1 else w["s"]
            out += text[at:i] + put
            at = i + len(w["s"])
    return out + text[at:]


def expected(text, say):
    """The phrases to expect: from the text as written if it is read as `say` is, as kanji tell words apart."""
    a = phrases(say)
    text = text.split("・")[0]
    for t in dict.fromkeys([in_kanji(text), text, in_kanji(say)]):
        if t != say:
            b = phrases(t)
            if plain("".join("".join(p["m"]) for p in b)) == plain("".join("".join(p["m"]) for p in a)) and sum(len(p["m"]) for p in b) == sum(len(p["m"]) for p in a):
                return b
    return a


WRITTEN = written()
