"""Checks the N5 syllabus (content/syllabus/n5/places.txt) against the inventory, and writes docs/N5_シラバス.md.

  python3 -I tools/syllabus/check_n5.py           # check only
  python3 -I tools/syllabus/check_n5.py --write   # check, then write the document

Checks: every word (use and know), grammar point and kana is placed exactly once; words sit in the tier the
inventory gives them; a grammar point comes after the points it needs; places hold a sensible number of items.
"""

import csv
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, "content", "syllabus", "n5")

# Grammar a point needs first (in an earlier place, or earlier in the same place).
NEEDS = {
    "G02": "G01", "G03": "G01", "G04": "G03", "G05": "G01", "G06": "G01", "G10": "G03",
    "G07": "G01", "G08": "G07", "G09": "G07", "G11": "G10", "G12": "G11", "G13": "G12",
    "G18": "G17", "G19": "G17", "G20": "G17", "G21": "G17", "G22": "G17", "G23": "G17", "G24": "G17",
    "G25": "G17", "G27": "G26", "G28": "G17", "G29": "G17", "G30": "G28 G29", "G81": "G17", "G82": "G17",
    "G32": "G31", "G33": "G31", "G35": "G34", "G83": "G31 G34", "G39": "G32",
    "G42": "G17", "G43": "G18", "G44": "G17", "G45": "G44", "G46": "G42",
    "G49": "G48", "G50": "G48", "G51": "G48", "G52": "G48", "G53": "G48", "G54": "G48", "G55": "G48",
    "G57": "G56", "G59": "G58", "G60": "G58", "G61": "G17", "G62": "G58",
    "G64": "G63", "G65": "G63", "G66": "G63", "G67": "G52 G19", "G70": "G31 G34", "G71": "G58",
    "G73": "G31", "G74": "G17", "G75": "G58", "G76": "G56", "G77": "G56 G58 G63", "G80": "G18",
    "G68": "G31", "G69": "G68", "G40": "G17", "G41": "G17", "G38": "G17", "G36": "G01", "G37": "G36",
}


def load():
    vocab = [r for r in csv.DictReader(open(os.path.join(DATA, "vocab.csv"), encoding="utf-8")) if r["tier"] != "skip"]
    grammar = list(csv.DictReader(open(os.path.join(DATA, "grammar.csv"), encoding="utf-8")))
    kana = list(csv.DictReader(open(os.path.join(DATA, "kana.csv"), encoding="utf-8")))
    return vocab, grammar, kana


def parse(path):
    towns, errors = [], []
    for n, line in enumerate(open(path, encoding="utf-8"), 1):
        line = line.rstrip("\n")
        if not line.strip() or line.startswith("#"):
            continue
        if line.startswith("== "):
            num, mp, en, ja, theme = [p.strip() for p in line[3:].split("|")]
            towns.append({"number": int(num), "map": mp, "en": en, "ja": ja, "theme": theme, "places": []})
        elif line.startswith("-- "):
            num, en, ja, can = [p.strip() for p in line[3:].split("|")]
            towns[-1]["places"].append({"number": int(num), "en": en, "ja": ja, "can": can,
                                        "kana": [], "use": [], "know": [], "grammar": [], "line": n})
        else:
            m = re.match(r"(kana|use|know|grammar):\s*(.*)$", line)
            if not m:
                errors.append(f"line {n}: cannot read: {line}")
                continue
            towns[-1]["places"][-1][m[1]] += m[2].split()
    return towns, errors


def kana_ids(tokens, all_ids):
    out = []
    for t in tokens:
        if "-" in t:
            a, b = t.split("-")
            out += [k for k in all_ids if a <= k <= b]
        else:
            out.append(t)
    return out


def check():
    vocab, grammar, kana = load()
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

    placed, gplaced, kplaced = {}, {}, {}
    order = []  # grammar in teaching order
    all_kana = [k["id"] for k in kana]
    gids = {g["id"] for g in grammar}
    for t in towns:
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
                    order.append(g)
            p["kana_ids"] = kana_ids(p["kana"], all_kana)
            for k in p["kana_ids"]:
                if k in kplaced:
                    errors.append(f"{where}: kana {k} is already in {kplaced[k]}")
                kplaced[k] = where
    missing_words = [r for r in vocab if r["id"] not in placed]
    for tier in ("use", "know"):
        left = [f"{r['written']}" + (f":{r['reading']}" if len(by_written[r['written']]) > 1 else "")
                for r in missing_words if r["tier"] == tier]
        if left:
            errors.append(f"{tier} words not placed ({len(left)}): " + " ".join(left))
    left = sorted(gids - set(gplaced))
    if left:
        errors.append(f"grammar not placed: {' '.join(left)}")
    left = [k for k in all_kana if k not in kplaced]
    if left:
        errors.append(f"kana not placed: {' '.join(left)}")
    return towns, errors, {g["id"]: g for g in grammar}, {k["id"]: k for k in kana}


def write_doc(towns, gmap, kmap):
    lines = ["# N5 のシラバス（Town と Chapter）", "",
             "状態：**案**。`content/syllabus/n5/places.txt` から `python3 -I tools/syllabus/check_n5.py --write` で作る。この文書は直接書き換えない。",
             "方針は [教材の構成.md](教材の構成.md)、語彙と文法の一覧は [N5_語彙と文法.md](N5_語彙と文法.md)。", ""]
    places = sum(len(t["places"]) for t in towns)
    use = sum(1 for t in towns for p in t["places"] for w in p["words"] if w[0] == "use")
    know = sum(1 for t in towns for p in t["places"] for w in p["words"] if w[0] == "know")
    talks = sum((len(t["places"]) + 2) // 3 for t in towns)
    lines += ["## 全体", "",
              "| Town | Chapter | 使う語 | わかる語 | 文法 | かな | 電話 |", "|---|---|---|---|---|---|---|"]
    for t in towns:
        ps = t["places"]
        lines.append(f"| {t['number']}. {t['ja']}（{t['en']}） | {len(ps)} | "
                     f"{sum(1 for p in ps for w in p['words'] if w[0] == 'use')} | "
                     f"{sum(1 for p in ps for w in p['words'] if w[0] == 'know')} | "
                     f"{sum(len(p['grammar']) for p in ps)} | {sum(len(p['kana_ids']) for p in ps)} | {(len(ps) + 2) // 3} |")
    lines += [f"| **合計** | **{places}** | **{use}** | **{know}** | **{len(gmap)}** | **{len(kmap)}** | **{talks}** |", "",
              f"Lesson は 1 Chapter に 3 つで **{places * 3}**、1 Lesson 4 分で約 **{places * 3 * 4 / 60:.0f}時間**。",
              "電話（人が書いた台本。AI の会話ではない）は、Town の 3 Chapter ごと（区域の終わり）に置く。", ""]
    for t in towns:
        lines += [f"## {t['number']}. {t['ja']}（{t['en']}）", "", f"テーマ：{t['theme']}", "",
                  "| Chapter | 場面 | できること | 使う語 | わかる語 | 文法 |", "|---|---|---|---|---|---|"]
        for i, p in enumerate(t["places"], 1):
            use_w = "、".join(r["written"] for tier, r in p["words"] if tier == "use")
            know_w = "、".join(r["written"] for tier, r in p["words"] if tier == "know")
            if p["kana_ids"]:
                ks = [kmap[k]["kana"] for k in p["kana_ids"]]
                use_w = f"**かな**：{' '.join(ks)}<br>{use_w}"
            gram = "<br>".join(f"{g} {gmap[g]['pattern']}" for g in p["grammar"])
            lines.append(f"| {p['number']} | {p['ja']} | {p['can']} | {use_w} | {know_w} | {gram} |")
            if i % 3 == 0 or i == len(t["places"]):
                last = i == len(t["places"])
                note = ("。Town のまとめも兼ねる" + ("。N5 の旅全体も振り返る" if t is towns[-1] else "")) if last else ""
                lines.append(f"| 📞 | 電話 | Chapter {max(1, i - 2) if i % 3 == 0 else i - (i - 1) % 3}〜{i} の場面を台本の電話で話す{note} | | | |")
        lines.append("")
    open(os.path.join(ROOT, "docs", "N5_シラバス.md"), "w", encoding="utf-8").write("\n".join(lines))


def write_json(towns, gmap, kmap):
    """The syllabus as the TypeScript tools read it (apps/web/scripts/syllabus-content.ts): places in order, each
    with its items. Generated; do not edit."""
    places = []
    seq = 0
    for t in towns:
        for p in t["places"]:
            seq += 1
            items = [{"kind": "kana", "code": k, "label": kmap[k]["kana"], "script": kmap[k]["script"],
                      "rule": kmap[k]["kind"] == "rule"} for k in p["kana_ids"]]
            items += [{"kind": "word", "code": r["id"], "label": r["written"], "reading": r["reading"], "tier": tier,
                       "meaning": r["meaning_en"], "pos": r["pos"]} for tier, r in p["words"]]
            items += [{"kind": "grammar", "code": g, "label": gmap[g]["pattern"], "meaning": gmap[g]["meaning_en"]}
                      for g in p["grammar"]]
            places.append({"seq": seq, "town": t["number"], "townJa": t["ja"], "townEn": t["en"], "map": t["map"],
                           "number": p["number"], "sceneEn": p["en"], "sceneJa": p["ja"], "canDo": p["can"],
                           "items": items})
    exceptions = []
    for line in open(os.path.join(DATA, "exceptions.txt"), encoding="utf-8"):
        if line.strip() and not line.startswith("#"):
            exceptions.append(line.split("|", 1)[0].strip())
    with open(os.path.join(DATA, "syllabus.json"), "w", encoding="utf-8") as f:
        json.dump({"rank": "n5", "places": places, "exceptions": exceptions}, f, ensure_ascii=False, indent=1)
        f.write("\n")


def main():
    towns, errors, gmap, kmap = check()
    for t in towns:
        for p in t["places"]:
            n = sum(1 for w in p["words"] if w[0] == "use")
            if not p["kana_ids"] and not (4 <= n <= 12):
                print(f"note: town {t['number']} place {p['number']} has {n} use words")
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    print("ok:", sum(len(t["places"]) for t in towns), "places")
    if "--write" in sys.argv:
        write_doc(towns, gmap, kmap)
        write_json(towns, gmap, kmap)
        print("wrote docs/N5_シラバス.md and content/syllabus/n5/syllabus.json")


if __name__ == "__main__":
    main()
