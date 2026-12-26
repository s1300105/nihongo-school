"""Finds the places where the pitch jumps, which judge.py does not look for: the accent is right, but the voice drops
before a word and leaps up in it (あれも／ミ↓セ↑デスカ).

    python jump.py heard.jsonl... > jumps.jsonl

Nothing is listened to here: it reads what check.py wrote. Each line is { path, voice, text, say, j: [jump, ...] }, a jump
being { i: phrase, t: its text, down, up, over } in semitones:
  down   from the end of the phrase before to the lowest point at the start of this one (null: first, or after a pause)
  up     from that lowest point to the top of this phrase
  over   how much higher this top is than that of the phrase before
The voice begins most phrases with some drop and rise: how much is too much is for a person to say (README.md).
"""
import json
import sys

import numpy as np

from accent import expected
from judge import regroup

PAUSE = 0.35  # (seconds from the start of a phrase's last mora to the next phrase: longer is a pause)


def low(v):
    """The lowest pitch that is held for 40 ms: a consonant pulls it down for less than that."""
    v = v[np.isfinite(v)]
    return float(min(np.median(v[i : i + 4]) for i in range(len(v) - 3))) if len(v) >= 4 else None


def high(v):
    v = v[np.isfinite(v)]
    return float(np.percentile(v, 85)) if len(v) >= 4 else None


def jumps(x):
    want = expected(x["text"], x["say"])
    if sum(len(p["m"]) for p in want) != sum(len(p["m"]) for p in x["phr"]):
        return []
    x = regroup(x, want)
    f = np.array(x["f0"], dtype=float) / 10
    f[f == 0] = np.nan
    end = x["dur"] - (x["tail"] or 0)
    at = [t for p in x["phr"] for t in p["at"]]
    out, k, before, prev = [], 0, None, None
    for i, p in enumerate(x["phr"]):
        n = len(p["m"])
        t = [*at[k : k + n], next((u for u in at[k + n :] if u is not None), end)]
        k += n
        if n < 2 or None in t:
            before = prev = None
            continue
        t = [min(b, a + 0.3) if j == n - 1 else b for j, (a, b) in enumerate(zip([0, *t], [*t, 0])) if j <= n]
        seg = [f[int(round(t[j] * 100)) : max(int(round(t[j] * 100)) + 1, int(round(t[j + 1] * 100)))] for j in range(n)]
        acc = p["ok"][0] if p.get("ok") else p["acc"]
        # The top is looked for up to the accent (a flat phrase: its first four morae), never in the か, ね, よ at the end.
        last = min(n, acc + 1 if acc > 1 else 2 if acc == 1 else 4)
        if p["t"][-1] in "かねよ" and last == n and n > 2:
            last -= 1
        top = max((v for v in map(high, seg[:last]) if v is not None), default=None)
        start = low(np.concatenate(seg[:2]))
        if top is not None and start is not None:
            gap = prev is not None and (x["phr"][i - 1].get("end") or t[0] - prev > PAUSE)
            out.append({
                "i": i, "t": p["t"], "up": round(top - start, 1),
                "down": round(before[0] - start, 1) if before and before[0] is not None and not gap else None,
                "over": round(top - before[1], 1) if before and not gap else None,
            })
            before = (high(seg[-1]), top)
        else:
            before = None
        prev = t[n - 1]
    return out


if __name__ == "__main__":
    for f in sys.argv[1:]:
        for line in open(f):
            x = json.loads(line)
            j = [] if "error" in x else jumps(x)
            if j:
                print(json.dumps({**{k: x[k] for k in ("path", "voice", "text", "say")}, "j": j}, ensure_ascii=False))
