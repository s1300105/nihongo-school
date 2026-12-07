"""Japanese text tools: tokenizing (SudachiPy), vocabulary level checks and furigana."""

from __future__ import annotations

import html
import re
from dataclasses import dataclass
from functools import cache

KANJI = re.compile(r"[一-鿿々]")
CONTENT_POS = {"名詞", "動詞", "形容詞", "形容動詞", "副詞", "連体詞", "感動詞"}
SKIP_POS2 = {"固有名詞", "数詞"}

# Highest JLPT number (= easiest level) to the lowest number allowed without a gloss.
LEVEL_MIN_JLPT = {"intro": 5, "beginner": 4, "intermediate": 3}


@dataclass(frozen=True)
class Token:
    surface: str
    reading: str  # hiragana
    lemma: str
    pos: str
    pos2: str

    @property
    def is_content(self) -> bool:
        return self.pos in CONTENT_POS and self.pos2 not in SKIP_POS2


def kata_to_hira(text: str) -> str:
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in text)


@cache
def _tokenizer():
    from sudachipy import dictionary, tokenizer

    return dictionary.Dictionary().tokenizer(), tokenizer.Tokenizer.SplitMode.C


def tokenize(text: str) -> list[Token]:
    tok, mode = _tokenizer()
    out = []
    for m in tok.tokenize(text, mode):
        pos = m.part_of_speech()
        out.append(Token(m.surface(), kata_to_hira(m.reading_form()), m.dictionary_form(), pos[0], pos[1]))
    return out


def ruby(surface: str, reading: str) -> str:
    """<ruby> markup that keeps okurigana outside the ruby text: 預けて -> <ruby>預<rt>あず</rt></ruby>けて."""
    if not KANJI.search(surface) or not reading or reading == surface:
        return html.escape(surface)
    # Strip shared kana at the end and start.
    s, r = surface, reading
    tail = ""
    while s and r and s[-1] == r[-1] and not KANJI.match(s[-1]):
        tail = s[-1] + tail
        s, r = s[:-1], r[:-1]
    head = ""
    while s and r and s[0] == r[0] and not KANJI.match(s[0]):
        head += s[0]
        s, r = s[1:], r[1:]
    if not s or not r:
        return html.escape(surface)
    return f"{html.escape(head)}<ruby>{html.escape(s)}<rt>{html.escape(r)}</rt></ruby>{html.escape(tail)}"


def furigana_html(text: str, needs_ruby=lambda t: True) -> str:
    """Ruby for every token with kanji for which needs_ruby(token) is true."""
    parts = []
    for t in tokenize(text):
        parts.append(
            ruby(t.surface, t.reading) if KANJI.search(t.surface) and needs_ruby(t) else html.escape(t.surface)
        )
    return "".join(parts)


@dataclass
class LevelReport:
    total_content_words: int
    unknown: list[str]
    above_level: list[dict]

    def as_dict(self) -> dict:
        return {
            "total_content_words": self.total_content_words,
            "unknown": self.unknown,
            "above_level": self.above_level,
        }


def level_check(text: str, level: str, lookup: dict[str, int | None], allowed: set[str]) -> LevelReport:
    """lookup: lemma -> JLPT number (5 easiest) or None if the word is in the dictionary without a level.
    allowed: lemmas that are fine regardless (this set's 8 expressions)."""
    min_jlpt = LEVEL_MIN_JLPT[level]
    seen: set[str] = set()
    unknown: list[str] = []
    above: list[dict] = []
    count = 0
    for t in tokenize(text):
        if not t.is_content or t.lemma in seen:
            continue
        seen.add(t.lemma)
        count += 1
        if t.lemma in allowed or t.surface in allowed:
            continue
        if t.lemma not in lookup:
            if KANJI.search(t.lemma):
                unknown.append(t.lemma)
            continue
        jlpt = lookup[t.lemma]
        if jlpt is not None and jlpt < min_jlpt:
            above.append({"lemma": t.lemma, "reading": t.reading, "jlpt": jlpt})
    return LevelReport(count, unknown, above)
