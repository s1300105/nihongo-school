"""Checks the N4 syllabus (content/syllabus/n4/places.txt) against the inventory, and writes its overview.

  python3 -I tools/syllabus/check_n4.py           # check only
  python3 -I tools/syllabus/check_n4.py --write   # check, then write content/syllabus/n4/places.md and syllabus.json

Same checks as N5 (tools/syllabus/check_n5.py): every word (use and know) and grammar point is placed exactly once;
words sit in the tier the inventory gives them; a grammar point comes after the points it needs; places hold a
sensible number of items. N4 has no kana.

状態：案（計画の content-4）。アプリが N4 を読み込むのは app-9。
"""

import csv
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, "content", "syllabus", "n4")

# Grammar a point needs first (in an earlier place, or earlier in the same place). N5 grammar is all taught before.
NEEDS = {
    "G103": "G102", "G106": "G105", "G104": "G103",
    "G112": "G111", "G114": "G111", "G113": "",
    "G118": "G117", "G119": "G117", "G120": "G117", "G121": "G119", "G122": "G120", "G123": "G120",
    "G129": "G128", "G126": "G128",
    "G135": "G130", "G136": "G131", "G138": "G132", "G176": "G157",
    "G139": "G140",
    "G149": "G147", "G148": "G147",
    "G156": "G155",
    "G163": "G123",
    "G165": "G166 G164", "G166": "G164",
}


def load():
    vocab = [r for r in csv.DictReader(open(os.path.join(DATA, "vocab.csv"), encoding="utf-8")) if r["tier"] != "skip"]
    grammar = list(csv.DictReader(open(os.path.join(DATA, "grammar.csv"), encoding="utf-8")))
    return vocab, grammar


def parse(path):
    towns, errors = [], []
    for n, line in enumerate(open(path, encoding="utf-8"), 1):
        line = line.rstrip("\n")
        if not line.strip() or line.startswith("#"):
            continue
        if line.startswith("== "):
            num, mp, en, ja, guest, theme = [p.strip() for p in line[3:].split("|")]
            towns.append({"number": int(num), "map": mp, "en": en, "ja": ja, "guest": guest, "theme": theme,
                          "places": []})
        elif line.startswith("-- "):
            num, en, ja, can = [p.strip() for p in line[3:].split("|")]
            towns[-1]["places"].append({"number": int(num), "en": en, "ja": ja, "can": can,
                                        "use": [], "know": [], "grammar": [], "line": n})
        else:
            m = re.match(r"(use|know|grammar):\s*(.*)$", line)
            if not m:
                errors.append(f"line {n}: cannot read: {line}")
                continue
            towns[-1]["places"][-1][m[1]] += m[2].split()
    return towns, errors


def check():
    vocab, grammar = load()
    towns, errors = parse(os.path.join(DATA, "places.txt"))
    by_written = {}
    for r in vocab:
        by_written.setdefault(r["written"], []).append(r)
    keys = {}
    for written, rows in by_written.items():
        for r in rows:
            keys[f"{written}:{r['reading']}"] = r
        if len(rows) == 1:
            keys[written] = rows[0]
    placed, gplaced = {}, {}
    gids = {g["id"] for g in grammar}
    for t in towns:
        if [p["number"] for p in t["places"]] != list(range(1, len(t["places"]) + 1)):
            errors.append(f"town {t['number']}: places are not numbered 1, 2, 3…")
        for p in t["places"]:
            where = f"town {t['number']} place {p['number']}"
            p["words"] = []
            for tier in ("use", "know"):
                for tok in p[tier]:
                    r = keys.get(tok)
                    if r is None:
                        hint = " (two rows share it: write written:reading)" if tok in by_written else ""
                        errors.append(f"{where}: unknown word {tok}{hint}")
                        continue
                    if r["id"] in placed:
                        errors.append(f"{where}: {tok} is already in {placed[r['id']]}")
                        continue
                    if r["tier"] != tier:
                        errors.append(f"{where}: {tok} is '{r['tier']}' in vocab.csv, listed as '{tier}'")
                    placed[r["id"]] = where
                    p["words"].append((tier, r))
            for g in p["grammar"]:
                if g not in gids:
                    errors.append(f"{where}: unknown grammar {g}")
                elif g in gplaced:
                    errors.append(f"{where}: {g} is already in {gplaced[g]}")
                else:
                    for need in NEEDS.get(g, "").split():
                        if need not in gplaced:
                            errors.append(f"{where}: {g} needs {need} first")
                    gplaced[g] = where
    for tier in ("use", "know"):
        left = [r["written"] + (f":{r['reading']}" if len(by_written[r["written"]]) > 1 else "")
                for r in vocab if r["id"] not in placed and r["tier"] == tier]
        if left:
            errors.append(f"{tier} words not placed ({len(left)}): " + " ".join(left))
    left = sorted(gids - set(gplaced))
    if left:
        errors.append(f"grammar not placed: {' '.join(left)}")
    return towns, errors, {g["id"]: g for g in grammar}


def write_doc(towns, gmap):
    lines = ["# N4 のシラバス（Town と Chapter）", "",
             "状態：**案**（計画の content-4）。`places.txt` から `python3 -I tools/syllabus/check_n4.py --write` で作る。"
             "この文書は直接書き換えない。",
             "町とゲストは [世界観.md](../../../docs/世界観.md) の 4.5 節、語彙と文法の一覧は [README.md](README.md)。", ""]
    places = sum(len(t["places"]) for t in towns)
    count = lambda ps, tier: sum(1 for p in ps for w in p["words"] if w[0] == tier)
    lines += ["## 全体", "", "| Town | ゲスト | Chapter | 使う語 | わかる語 | 文法 | 電話 |", "|---|---|---|---|---|---|---|"]
    for t in towns:
        ps = t["places"]
        lines.append(f"| {t['number']}. {t['ja']}（{t['en']}） | {t['guest']} | {len(ps)} | {count(ps, 'use')} | "
                     f"{count(ps, 'know')} | {sum(len(p['grammar']) for p in ps)} | {(len(ps) + 2) // 3} |")
    allp = [p for t in towns for p in t["places"]]
    lines += [f"| **合計** | | **{places}** | **{count(allp, 'use')}** | **{count(allp, 'know')}** | "
              f"**{len(gmap)}** | **{sum((len(t['places']) + 2) // 3 for t in towns)}** |", ""]
    for t in towns:
        lines += [f"## {t['number']}. {t['ja']}（{t['en']}）", "", f"ゲスト：{t['guest']}。テーマ：{t['theme']}", "",
                  "| Chapter | 場面 | できること | 使う語 | わかる語 | 文法 |", "|---|---|---|---|---|---|"]
        for i, p in enumerate(t["places"], 1):
            use_w = "、".join(r["written"] for tier, r in p["words"] if tier == "use")
            know_w = "、".join(r["written"] for tier, r in p["words"] if tier == "know")
            gram = "<br>".join(f"{g} {gmap[g]['pattern']}" for g in p["grammar"])
            lines.append(f"| {p['number']} | {p['ja']} | {p['can']} | {use_w} | {know_w} | {gram} |")
            if i % 3 == 0 or i == len(t["places"]):
                lines.append(f"| 📞 | 電話 | Chapter {i - 2 if i % 3 == 0 else i - (i - 1) % 3}〜{i} の場面を台本の電話で話す | | | |")
        lines.append("")
    open(os.path.join(DATA, "places.md"), "w", encoding="utf-8").write("\n".join(lines))


def write_json(towns, gmap):
    """The syllabus in the same shape as content/syllabus/n5/syllabus.json. Generated; do not edit."""
    places, seq = [], 0
    for t in towns:
        for p in t["places"]:
            seq += 1
            items = [{"kind": "word", "code": r["id"], "label": r["written"], "reading": r["reading"], "tier": tier,
                      "meaning": r["meaning_en"], "pos": r["pos"]} for tier, r in p["words"]]
            items += [{"kind": "grammar", "code": g, "label": gmap[g]["pattern"], "meaning": gmap[g]["meaning_en"]}
                      for g in p["grammar"]]
            places.append({"seq": seq, "town": t["number"], "townJa": t["ja"], "townEn": t["en"], "map": t["map"],
                           "number": p["number"], "sceneEn": p["en"], "sceneJa": p["ja"], "canDo": p["can"],
                           "items": items})
    exceptions = []
    path = os.path.join(DATA, "exceptions.txt")
    if os.path.exists(path):
        for line in open(path, encoding="utf-8"):
            if line.strip() and not line.startswith("#"):
                exceptions.append(line.split("|", 1)[0].strip())
    with open(os.path.join(DATA, "syllabus.json"), "w", encoding="utf-8") as f:
        json.dump({"rank": "n4", "places": places, "exceptions": exceptions}, f, ensure_ascii=False, indent=1)
        f.write("\n")


def main():
    towns, errors, gmap = check()
    for t in towns:
        if len(t["places"]) != 9:
            print(f"note: town {t['number']} has {len(t['places'])} places")
        for p in t["places"]:
            n = sum(1 for w in p["words"] if w[0] == "use")
            if not 4 <= n <= 12:
                print(f"note: town {t['number']} place {p['number']} has {n} use words")
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    print("ok:", sum(len(t["places"]) for t in towns), "places")
    if "--write" in sys.argv:
        write_doc(towns, gmap)
        write_json(towns, gmap)
        print("wrote content/syllabus/n4/places.md and content/syllabus/n4/syllabus.json")


if __name__ == "__main__":
    main()
