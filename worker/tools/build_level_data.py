"""Build data/levels/*.csv (vocabulary, kanji and grammar levels) from public sources.

    python tools/build_level_data.py \
        --waller-vocab path/to/yomitan-jlpt-vocab/original_data \
        --waller-kanji path/to/JLPT_Vocabulary/data/kanji/results/JLPT_kanji_ALL.csv \
        --jmdict path/to/JMdict_e.gz \
        --grammar path/to/wikibooks   (n5.txt ... n2.txt: raw wikitext of "JLPT Guide/JLPT N* Grammar")

Sources and licences are listed in data/levels/SOURCES.md. Standard library only.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import re
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "data" / "levels"

COMMON_TAGS = {"ichi1", "news1", "spec1", "spec2", "gai1"}
RARE_KANJI_FORM = re.compile(r"&(rK|iK|oK|sK|ateji);")

# JMdict part-of-speech entities -> short labels.
POS_LABELS = [
    ("&v1", "verb"),
    ("&v5", "verb"),
    ("&vk;", "verb"),
    ("&vs-i;", "verb"),
    ("&vs-s;", "verb"),
    ("&vz;", "verb"),
    ("&adj-i;", "i-adjective"),
    ("&adj-ix;", "i-adjective"),
    ("&adj-na;", "na-adjective"),
    ("&adv;", "adverb"),
    ("&n;", "noun"),
    ("&pn;", "pronoun"),
    ("&prt;", "particle"),
    ("&conj;", "conjunction"),
    ("&int;", "interjection"),
    ("&exp;", "expression"),
    ("&ctr;", "counter"),
    ("&suf;", "suffix"),
    ("&pref;", "prefix"),
    ("&adj-pn;", "pre-noun adjectival"),
    ("&aux", "auxiliary"),
    ("&cop;", "copula"),
    ("&num;", "numeric"),
]


# ---------------------------------------------------------------- JMdict


def read_jmdict(path: Path) -> dict[int, dict]:
    """seq -> {kanji: [(form, pri, rare)], readings: [(form, pri)], pos: str, glosses: [str]}"""
    entries: dict[int, dict] = {}
    with gzip.open(path, "rt", encoding="utf-8") as f:
        buf: list[str] = []
        for line in f:
            if line.startswith("<entry>"):
                buf = []
            buf.append(line)
            if line.startswith("</entry>"):
                e = parse_entry("".join(buf))
                entries[e["seq"]] = e
    return entries


def parse_entry(xml: str) -> dict:
    seq = int(re.search(r"<ent_seq>(\d+)</ent_seq>", xml).group(1))
    kanji = []
    for k in re.findall(r"<k_ele>(.*?)</k_ele>", xml, re.S):
        form = re.search(r"<keb>(.*?)</keb>", k).group(1)
        kanji.append((form, set(re.findall(r"<ke_pri>(.*?)</ke_pri>", k)), bool(RARE_KANJI_FORM.search(k))))
    readings = []
    for r in re.findall(r"<r_ele>(.*?)</r_ele>", xml, re.S):
        form = re.search(r"<reb>(.*?)</reb>", r).group(1)
        readings.append((form, set(re.findall(r"<re_pri>(.*?)</re_pri>", r))))
    first_sense = re.search(r"<sense>(.*?)</sense>", xml, re.S)
    pos_xml = " ".join(re.findall(r"<pos>(.*?)</pos>", first_sense.group(1))) if first_sense else ""
    pos = next((label for ent, label in POS_LABELS if ent in pos_xml), "")
    glosses = re.findall(r"<gloss>(.*?)</gloss>", first_sense.group(1)) if first_sense else []
    usually_kana = bool(first_sense and "&uk;" in first_sense.group(1))
    return {"seq": seq, "kanji": kanji, "readings": readings, "pos": pos, "glosses": glosses, "uk": usually_kana}


def frequency_rank(pri: set[str]) -> int | None:
    """nfXX marks the word's position in 500-word bands of a newspaper frequency list."""
    bands = [int(p[2:]) for p in pri if p.startswith("nf")]
    return (min(bands) - 1) * 500 + 250 if bands else None


# ---------------------------------------------------------------- vocabulary


def build_vocab(waller_dir: Path, jmdict: dict[int, dict]) -> list[dict]:
    rows: dict[tuple[str, str], dict] = {}
    for n in (5, 4, 3, 2, 1):  # easiest first: a word listed twice keeps the easier level
        with (waller_dir / f"n{n}.csv").open(encoding="utf-8") as f:
            for r in csv.DictReader(f):
                kana, kanji = r["kana"].strip(), r["kanji"].strip()
                seq = int(r["jmdict_seq"]) if r["jmdict_seq"].strip().isdigit() else None
                e = jmdict.get(seq) if seq else None
                lemma = kanji or kana
                key = (lemma, kana)
                if key in rows:
                    continue
                pri: set[str] = set()
                variants: list[str] = []
                pos, usually_kana = "", False
                if e:
                    pri = next((p for form, p, _ in e["kanji"] if form == kanji), set()) if kanji else set()
                    pri |= next((p for form, p in e["readings"] if form == kana), set())
                    variants = [form for form, _, rare in e["kanji"] if form != lemma and not rare]
                    if kanji and kana not in variants:
                        variants.append(kana)  # the same word written in kana
                    pos, usually_kana = e["pos"], e["uk"]
                rows[key] = {
                    "lemma": lemma,
                    "reading": kana,
                    "variants": "|".join(variants),
                    "jlpt": n,
                    "pos": pos,
                    "meaning_en": r["waller_definition"].strip().replace(",", ", "),
                    "common": "1" if pri & COMMON_TAGS else "0",
                    "frequency_rank": frequency_rank(pri) or "",
                    "usually_kana": "1" if usually_kana else "0",
                    "jmdict_seq": seq or "",
                }
    # Spellings of one JMdict entry (ありがとう N3, 有難う N1) are one word: give all of them its easiest level.
    easiest: dict[int, int] = {}
    for r in rows.values():
        if r["jmdict_seq"]:
            easiest[r["jmdict_seq"]] = max(easiest.get(r["jmdict_seq"], 0), r["jlpt"])
    for r in rows.values():
        if r["jmdict_seq"]:
            r["jlpt"] = easiest[r["jmdict_seq"]]
    apply_supplement(rows, OUT / "supplement.csv")
    return sorted(rows.values(), key=lambda x: (-int(x["jlpt"]), x["reading"]))


def apply_supplement(rows: dict[tuple[str, str], dict], path: Path) -> None:
    """supplement.csv: words placed by hand (greetings missing from Waller's N5 list). A supplement
    level only makes a word easier, never harder."""
    if not path.exists():
        return
    with path.open(encoding="utf-8") as f:
        for s in csv.DictReader(f):
            forms = {s["lemma"], *[v for v in s["variants"].split("|") if v]}
            hits = [r for r in rows.values() if r["lemma"] in forms or forms & set(r["variants"].split("|"))]
            for r in hits:
                r["jlpt"] = max(r["jlpt"], int(s["jlpt"]))
            key = (s["lemma"], s["reading"])
            if key in rows:
                continue
            rows[key] = {
                "lemma": s["lemma"],
                "reading": s["reading"],
                "variants": s["variants"],
                "jlpt": int(s["jlpt"]),
                "pos": "expression",
                "meaning_en": s["meaning_en"],
                "common": "1",
                "frequency_rank": "",
                "usually_kana": "1",
                "jmdict_seq": "",
            }


# ---------------------------------------------------------------- kanji


def build_kanji(path: Path) -> list[dict]:
    out: dict[str, int] = {}
    with path.open(encoding="utf-8") as f:
        for row in csv.reader(f):
            if len(row) < 2 or not row[1].strip().isdigit():
                continue
            ch, n = row[0].strip(), int(row[1])
            if len(ch) == 1:
                out[ch] = max(out.get(ch, 0), n)  # keep the easier level
    return [{"kanji": k, "jlpt": v} for k, v in sorted(out.items(), key=lambda x: (-x[1], x[0]))]


# ---------------------------------------------------------------- grammar


def clean_wiki(s: str) -> str:
    s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"（[ぁ-ゟー]+）", "", s)  # inline readings in examples: 食べ（たべ）る -> 食べる
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s)
    s = s.replace("''", "").replace("　", " ")
    return re.sub(r"\s+", " ", s).strip()


def norm_pattern(p: str) -> str:
    p = clean_wiki(p).replace("~", "〜").replace("～", "〜")
    return p.strip()


def first_sentence(text: str) -> str:
    text = clean_wiki(text)
    m = re.match(r"(.+?[.。])(\s|$)", text)
    return (m.group(1) if m else text)[:200]


def parse_heading_style(text: str, n: int) -> list[dict]:
    """N5-N3 pages: ===pattern=== then a description and '* Example: 日本語 ''English''' lines."""
    out = []
    parts = re.split(r"^===([^=].*?)===\s*$", text, flags=re.M)
    for i in range(1, len(parts), 2):
        pattern, body = norm_pattern(parts[i]), parts[i + 1]
        desc = "\n".join(
            line for line in body.splitlines() if line.strip() and not line.lstrip().startswith(("*", "{", "|", "!"))
        )
        ex = re.search(r"^\*\s*Example:\s*(.+?)''(.+?)''", body, re.M)
        out.append(
            {
                "pattern": pattern,
                "jlpt": n,
                "meaning_en": first_sentence(desc.split("\n")[0]) if desc else "",
                "connection": "",
                "example_ja": clean_wiki(ex.group(1)) if ex else "",
                "example_en": clean_wiki(ex.group(2)) if ex else "",
            }
        )
    return out


def parse_n2_style(text: str, n: int) -> list[dict]:
    """N2 page: '~pattern' lines followed by 意味： / 接続： / 例文： lines."""
    out = []
    lines = [clean_wiki(line) for line in text.splitlines()]
    current: dict | None = None
    for line in lines:
        if re.match(r"^[~〜～]", line) and "：" not in line:
            current = {
                "pattern": norm_pattern(line),
                "jlpt": n,
                "meaning_en": "",
                "connection": "",
                "example_ja": "",
                "example_en": "",
            }
            out.append(current)
        elif current:
            m = re.match(r"^[A-Z]?(意味|接続|例文)：\s*(.*)$", line)
            if m:
                field = {"意味": "meaning_en", "接続": "connection", "例文": "example_ja"}[m.group(1)]
                if not current[field]:
                    current[field] = m.group(2).strip()
    return [g for g in out if g["meaning_en"]]


def build_grammar(folder: Path) -> list[dict]:
    rows: dict[str, dict] = {}
    for n in (5, 4, 3, 2):
        path = folder / f"n{n}.txt"
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8")
        items = parse_n2_style(text, n) if n == 2 else parse_heading_style(text, n)
        for g in items:
            if g["pattern"] and g["pattern"] not in rows:  # keep the easier level
                rows[g["pattern"]] = g
    return list(rows.values())


def write(name: str, rows: list[dict]) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with (OUT / name).open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print(f"{name}: {len(rows)} rows")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--waller-vocab", type=Path, required=True)
    ap.add_argument("--waller-kanji", type=Path, required=True)
    ap.add_argument("--jmdict", type=Path, required=True)
    ap.add_argument("--grammar", type=Path, required=True)
    a = ap.parse_args()
    write("vocab.csv", build_vocab(a.waller_vocab, read_jmdict(a.jmdict)))
    write("kanji.csv", build_kanji(a.waller_kanji))
    write("grammar.csv", build_grammar(a.grammar))


if __name__ == "__main__":
    main()
