"""Count how often each N5 or N4 word comes back after the place that teaches it (計画 content-13・content-16).

Usage: python3 -I tools/syllabus/reuse.py [--rank n5|n4] [--write]   (default: n4)

A word a learner meets in one place only is easy to forget. For every "use" word of N4, this counts the later
places (in the order of the towns) whose sentences or dialogue use it again, as the content checker reads them
(apps/web/scripts/syllabus-content.ts --json). Words of the last place have no later place and are left out.

With --write, the list of words that never come back goes to content/syllabus/n4/reuse.md; without it, only the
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


def places():
    run = subprocess.run(
        ["npx", "tsx", "scripts/syllabus-content.ts", "--rank", RANK, "--json"],
        cwd=WEB, capture_output=True, text=True, check=True,
    )
    found = json.loads(run.stdout)
    found.sort(key=lambda p: p["content"]["seq"])
    return found


def count(found):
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
    rows = []
    for code, (seq, key, label, tier) in taught.items():
        if tier != "use" or seq == last:
            continue
        later = sorted({k for s, k in seen[code] if s > seq})
        rows.append((key, label, later))
    return rows


def main():
    rows = count(places())
    once = [r for r in rows if not r[2] and r[1] not in NOT_READ]
    unread = [r for r in rows if not r[2] and r[1] in NOT_READ]
    print(f"{RANK.upper()} の使う語 {len(rows)} 語のうち、後の場所に一度も出ない語 {len(once)} 語")
    if "--write" not in sys.argv:
        return
    lines = [
        f"# {RANK.upper()} で、習った場所のあとに一度も出ない語",
        "",
        f"`python3 -I tools/syllabus/reuse.py --rank {RANK} --write` で作り直す（計画 content-13・content-16）。手で直さない。",
        "",
        f"使う語 {len(rows)} 語のうち {len(once)} 語。最後の場所の語は数えない。",
        "",
        "| 習う場所 | 語 |",
        "|---|---|",
    ]
    by_place = collections.defaultdict(list)
    for key, label, _ in once:
        by_place[key].append(label)
    for key, labels in by_place.items():
        lines.append(f"| {key} | {'・'.join(labels)} |")
    if not once:
        lines.append("| — | なし |")
    if unread:
        lines += [
            "",
            "点検の道具が文の中に見つけられない語（数えられないので、上の表に入れない）："
            + "・".join(f"{label}（{key}）" for key, label, _ in unread),
        ]
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"書き直した: {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
