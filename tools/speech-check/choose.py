"""Takes the best way of saying each doubtful recording, from what check.py heard of the ways fix.py made.

    python choose.py doubts.jsonl heard-of-the-ways.jsonl... --out chosen.jsonl --left left.jsonl

A way is taken only where it is clearly better than the recording there is. chosen.jsonl has { path, voice, text, ssml,
take: the way's file, was, now: how doubtful }; left.jsonl has the doubts that nothing made better, as judge.py wrote them.
"""
import argparse
import json
import re

from judge import doubts, far, kata

LETTER = re.compile(r"^[ぁ-ゖァ-ヺ]$")


def bad(d, sure=0.8):
    """How doubtful a recording is, in semitones of a wrong accent (0: nothing found)."""
    return sum(q["off"] * (0.5 if q["k"] == "read" else 1) for q in d if q["off"] >= sure or q["k"] != "pitch")


def main():
    a = argparse.ArgumentParser()
    a.add_argument("doubts")
    a.add_argument("heard", nargs="+")
    a.add_argument("--out", required=True)
    a.add_argument("--left", required=True)
    o = a.parse_args()
    ways = {}
    for f in o.heard:
        for line in open(f):
            x = json.loads(line)
            if "error" not in x:
                ways.setdefault(x["of"], []).append(x)
    with open(o.out, "w") as out, open(o.left, "w") as left:
        for line in open(o.doubts):
            x = json.loads(line)
            was, best = bad(x["d"]), None
            for w in ways.get(x["path"], []):
                if LETTER.match(x["text"]):
                    now = -w["sc"] + 2 * (far(kata(w["dec"]), kata(w["say"])) > 0) + 5 * (w["gap"] > 0.05)
                    was = 99
                else:
                    if not w["kana"]:
                        # (checked without Whisper: the CTC model must not find the sounds less like the reading)
                        w["kana"] = w["dec"] if far(kata(w["dec"]), "".join("".join(p["m"]) for p in w["phr"])) == 0 else "".join("".join(p["m"]) for p in w["phr"])
                    now = bad(doubts(w)) + 0.15 * w["ssml"].count("<phoneme") + 0.3 * max(0, -1.2 - (w["sc"] or 0))
                if best is None or now < best[0]:
                    best = (now, w)
            if best and best[0] < was - 0.7 and best[0] < max(1.2, min(2, was * 0.5)):
                w = best[1]
                out.write(json.dumps({"path": x["path"], "voice": x["voice"], "text": x["text"], "ssml": w["ssml"], "take": w["path"], "was": round(was, 2), "now": round(best[0], 2)}, ensure_ascii=False) + "\n")
            else:
                left.write(line)


main()
