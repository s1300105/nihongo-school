"""Count how often each N5 or N4 word comes back after the place that teaches it (計画 content-13・content-16).

Usage: python3 -I tools/syllabus/reuse.py [--rank n5|n4] [--write]   (default: n4)

A word a learner meets in one place only is easy to forget. For every "use" and "know" word of the rank, this
counts the later places (in the order of the towns) whose sentences or dialogue use it again, as the content checker
reads them (apps/web/scripts/syllabus-content.ts --json). N5 words that come back in the N4 towns count as well. Words
of the last place have no later place in their rank and are left out.

With --write, the lists of words that never come back go to content/syllabus/<rank>/reuse.md; without it, only the
counts are printed. Run python3 -I tools/syllabus/check_n4.py --write first, so that syllabus.json is fresh.
"""

import collections
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / "apps" / "web"
RANK = sys.argv[sys.argv.index("--rank") + 1] if "--rank" in sys.argv else "n4"
OUT = ROOT / "content" / "syllabus" / RANK / "reuse.md"
# Words the content checker cannot find in a sentence (docs/教材の書き方.md, N4 の町の「書き方」): they are listed
# apart, because a later sentence that uses them is not counted.
NOT_READ = {
    "n4": {"けれど", "二階建て", "一度", "ほど", "開く"},
    "n5": set(),
}[RANK]


def places(rank):
    run = subprocess.run(
        ["npx", "tsx", "scripts/syllabus-content.ts", "--rank", rank, "--json"],
        cwd=WEB, capture_output=True, text=True, check=True,
    )
    found = json.loads(run.stdout)
    found.sort(key=lambda p: p["content"]["seq"])
    return found


def count(found, after):
    taught = {}
    seen = collections.defaultdict(set)
    for p in found:
        c = p["content"]
        key = f"{p['town']}-{p['place']}"
        for w in c["words"]:
            taught.setdefault(w["code"], (c["seq"], key, w["label"], w["tier"]))
        for kind in ("sentences", "dialogue"):
            for s in c[kind]:
                for code in s["words"]:
                    seen[code].add((c["seq"], key))
    last = max(p["content"]["seq"] for p in found)
    next_rank = {code for p in after for kind in ("sentences", "dialogue") for s in p["content"][kind] for code in s["words"]}
    rows = []
    for code, (seq, key, label, tier) in taught.items():
        if seq == last:
            continue
        later = sorted({k for s, k in seen[code] if s > seq})
        if code in next_rank:
            later.append("n4")
        rows.append((key, label, later, tier))
    return rows


def table(rows):
    by_place = collections.defaultdict(list)
    for key, label, _, _ in rows:
        by_place[key].append(label)
    lines = ["| 習う Chapter | 語 |", "|---|---|"]
    lines += [f"| {key} | {'・'.join(labels)} |" for key, labels in by_place.items()]
    return lines if by_place else lines + ["| — | なし |"]


def main():
    rows = count(places(RANK), places("n4") if RANK == "n5" else [])
    lines = [
        f"# {RANK.upper()} で、習った Chapter のあとに一度も出ない語",
        "",
        f"`python3 -I tools/syllabus/reuse.py --rank {RANK} --write` で作り直す（計画 content-13・content-16）。手で直さない。",
        "",
        "最後の Chapter の語は数えない。" + ("N4 の Town の文に出る語は、出たものとして数える。" if RANK == "n5" else ""),
    ]
    for tier, name in (("use", "使う語"), ("know", "わかる語")):
        mine = [r for r in rows if r[3] == tier]
        never = [r for r in mine if not r[2] and r[1] not in NOT_READ]
        text = f"{name} {len(mine)} 語のうち {len(never)} 語"
        print(f"{RANK.upper()}: 後の Chapter に一度も出ない語は、{text}")
        lines += ["", f"## {name}", "", f"{text}。", "", *table(never)]
    unread = [r for r in rows if not r[2] and r[1] in NOT_READ]
    if unread:
        lines += [
            "",
            "点検の道具が文の中に見つけられない語（数えられないので、上の表に入れない）："
            + "・".join(f"{label}（{key}）" for key, label, _, _ in unread),
        ]
    if "--write" in sys.argv:
        OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"書き直した: {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
