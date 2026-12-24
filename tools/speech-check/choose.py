"""Takes the best way of saying each doubtful recording, from what check.py heard of the ways fix.py made.

    python choose.py doubts.jsonl heard-of-the-ways.jsonl... --out chosen.jsonl --left left.jsonl [--second heard... --ask ask.jsonl]

A way is taken only where it is clearly better than the recording there is. chosen.jsonl has { path, voice, text, ssml,
take: the way's file, was, now: how doubtful }; left.jsonl has the doubts that nothing made better, as judge.py wrote them.

A word written in kanji to get its accent right may be read another way (町 as ちょう). So second.py must hear the way (and
the recording there is) too: --second has what it heard, and a way whose reading it hears less well than that of the
recording is not taken. --ask lists the best ways it has not heard yet: let it hear those and choose again, until none.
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
    a.add_argument("--second", nargs="+", default=[])
    a.add_argument("--ask")
    o = a.parse_args()
    second = {}
    for f in o.second:
        for line in open(f):
            x = json.loads(line)
            if "far" in x:
                second[x["path"]] = x["far"]
    ways = {}
    for f in o.heard:
        for line in open(f):
            x = json.loads(line)
            if "error" not in x:
                ways.setdefault(x["of"], []).append(x)
    ask = open(o.ask, "w") if o.ask else None
    with open(o.out, "w") as out, open(o.left, "w") as left:
        for line in open(o.doubts):
            x = json.loads(line)
            was, best = bad(x["d"]), None
            for w in ways.get(x["path"], []):
                if second.get(w["path"], 0) > second.get(x["path"], 0):
                    continue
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
                if ask and w["path"] not in second:
                    ask.write(json.dumps({k: w[k] for k in ("path", "voice", "text", "say", "of", "ssml")}, ensure_ascii=False) + "\n")
            else:
                left.write(line)


if __name__ == "__main__":
    main()
