"""List the places where homework, translate and essay repeat themselves, town by town.

Usage: python3 -I tools/syllabus/repeats.py [--write]

Three kinds of repeats (計画 content-12):
  A. the same finished sentence in two exercises (homework, translate, essay lines), in one place or across places
  B. the same sentence form used four times or more in one town (nouns and numbers taken out: 私は日本人です and
     たぬきさんは先生です are both NはNです)
  C. the same essay title twice in a rank

Greetings that a self-introduction needs every time (はじめまして など) are left out of A.
With --write, the list goes to content/syllabus/<rank>/repeats.md; without it, only the counts are printed.
"""

import collections
import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SYLLABUS = ROOT / "content" / "syllabus"
RANKS = ("n5", "n4")
GREETINGS = {"はじめまして。", "よろしくおねがいします。", "おやすみなさい。"}
NOUN_POS = ("noun", "pronoun", "counter", "number")
EXTRA_NOUNS = ("私", "これ", "それ", "あれ", "ここ", "そこ", "あそこ", "誰", "何")
KINDS = {"homework": "宿題", "translate": "翻訳", "essay": "作文"}
BLANK = re.compile(r"\[[^\]]*\]")


def nouns():
    found = set(EXTRA_NOUNS)
    for rank in RANKS:
        with open(SYLLABUS / rank / "vocab.csv", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                if row["pos"].startswith(NOUN_POS):
                    found.add(row["written"])
    return re.compile("|".join(map(re.escape, sorted(found, key=len, reverse=True))))


def form(sentence, noun):
    s = re.sub(r"(さん|ちゃん)", "", sentence)
    s = re.sub(r"[一二三四五六七八九十百千万0-9]+", "#", s)
    s = noun.sub("N", s)
    return re.sub(r"N(の?N)+", "N", s)


def exercises(rank):
    """(place, kind, finished sentence) for every homework, translate and essay line."""
    out = []
    for path in sorted((SYLLABUS / rank / "places").glob("*.json"), key=lambda p: [int(x) for x in p.stem.split("-")]):
        place = path.stem
        data = json.loads(path.read_text(encoding="utf-8"))
        for row in data.get("homework", []):
            out.append((place, "宿題", BLANK.sub(row[1], row[0])))
        for row in data.get("translate", []):
            out.append((place, "翻訳", BLANK.sub(row[2], row[1])))
        for essay in data.get("essay", []):
            for line in essay["lines"]:
                out.append((place, "作文", BLANK.sub(line[1], line[0]) if len(line) > 2 else line[0]))
    return out


def titles(rank):
    out = collections.defaultdict(list)
    for path in sorted((SYLLABUS / rank / "places").glob("*.json")):
        for essay in json.loads(path.read_text(encoding="utf-8")).get("essay", []):
            out[essay["title"]].append(path.stem)
    return {t: p for t, p in out.items() if len(p) > 1}


def report(rank, noun):
    rows = exercises(rank)
    same = collections.defaultdict(list)
    for place, kind, s in rows:
        if s not in GREETINGS:
            same[s].append(f"{place} {kind}")
    same = {s: w for s, w in same.items() if len(w) > 1}

    forms = collections.defaultdict(list)
    for place, kind, s in rows:
        forms[(place.split("-")[0], form(s, noun))].append((place, kind, s))
    forms = {k: v for k, v in forms.items() if len(v) >= 4}

    twice = titles(rank)

    lines = [
        f"# {rank.upper()} の宿題・翻訳・作文の繰り返し",
        "",
        "`tools/syllabus/repeats.py --write` が作る一覧です（手で直さない）。計画の content-12 で使います。",
        "",
        f"- 宿題・翻訳・作文の文：{len(rows)} 文",
        f"- A. 同じ文が二度以上：{len(same)} 文",
        f"- B. 一つの町で四度以上の同じ形：{len(forms)} 形",
        f"- C. 同じ作文の題：{len(twice)} 題",
        "",
        "## A. 同じ文",
        "",
    ]
    lines += ["| 文 | 出る所 |", "|---|---|"] if same else ["なし"]
    for s, w in sorted(same.items(), key=lambda x: (-len(x[1]), x[1][0])):
        lines.append(f"| {s} | {'、'.join(w)} |")
    lines += ["", "## B. 一つの町で四度以上の同じ形", ""]
    lines += ["| 町 | 形 | 回 | 文 |", "|---|---|---|---|"] if forms else ["なし"]
    for (town, f), v in sorted(forms.items(), key=lambda x: (int(x[0][0]), -len(x[1]))):
        examples = "／".join(f"{p} {k}「{s}」" for p, k, s in v)
        lines.append(f"| {town} | {f} | {len(v)} | {examples} |")
    lines += ["", "## C. 同じ作文の題", ""]
    lines += ["| 題 | 出る所 |", "|---|---|"] if twice else ["なし"]
    for t, p in sorted(twice.items()):
        lines.append(f"| {t} | {'、'.join(p)} |")
    return "\n".join(lines) + "\n", (len(rows), len(same), len(forms), len(twice))


def main():
    noun = nouns()
    for rank in RANKS:
        text, (n, a, b, c) = report(rank, noun)
        print(f"{rank}: {n} sentences, A {a}, B {b}, C {c}")
        if "--write" in sys.argv:
            (SYLLABUS / rank / "repeats.md").write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
