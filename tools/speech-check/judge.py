"""Finds the doubtful recordings in what check.py wrote. Nothing is listened to here, so it can be run again at once.

    python judge.py heard.jsonl... > doubts.jsonl

For each accent phrase the pitch of its morae is read from f0, the place it falls is found, and that is compared with
the accent expected (Open JTalk's, or WORDS below where that is known to be wrong). A phrase is given as doubtful only
where the difference is clear: a peak that comes one mora late (遅下がり) is normal in speech.
"""
import json, re, sys

import numpy as np


def contour(x):
    """Per phrase: the pitch of each mora (semitones over 100 Hz, None without voice)."""
    f0 = np.array(x["f0"]) / 10
    end = x["dur"] - (x["tail"] or 0)
    flat = [t for p in x["phr"] for t in p["at"]]
    out, i = [], 0
    for p in x["phr"]:
        row = []
        for t in p["at"]:
            after = next((u for u in flat[i + 1 :] if u is not None and t is not None and u > t), None)
            i += 1
            if t is None:
                row.append(None)
                continue
            stop = min(after if after is not None else end, t + 0.32)
            stop = max(stop, t + 0.06)
            v = f0[int((t + (stop - t) * 0.35) * 100) : int(stop * 100) + 1]
            v = v[v != 0]
            row.append(round(float(np.median(v)), 1) if len(v) >= 2 else None)
        out.append(row)
    return out


def falls(st):
    """For each place k (after mora k, 1..n-1) how far the pitch falls there within two morae."""
    n = len(st)
    out = []
    for k in range(1, n):
        a = [v for v in st[max(0, k - 1) : k] if v is not None]
        b = [v for v in st[k : k + 2] if v is not None]
        out.append(max(a) - min(b) if a and b else None)
    return out


def shape(st, acc):
    """How well a phrase fits an accent: the least-squares error (semitones) of the usual shape, low-high-low."""
    n = len(st)
    known = [i for i, v in enumerate(st) if v is not None]
    if len(known) < 2:
        return None
    y = np.array([st[i] for i in known])
    best = None
    for late in (0, 0.5, 1) if acc else (0,):
        h = []
        for i in range(n):
            top = acc + late if acc else n
            v = 1.0 if i + 1 <= top else (0.5 if i < top else 0.0)
            if i == 0 and acc != 1:
                v = 0.0
            if i == 0 and acc == 1 and late:
                v = 1 - 0.5 * late
            h.append(v)
        A = np.array([[1, h[i], -i] for i in known], dtype=float)
        # b (the step) at least 2.5 semitones; c (the slope down) between 0 and 1.2 a mora
        for c in np.arange(0, 1.3, 0.2):
            r = y + c * np.array(known)
            H = A[:, 1]
            for step in (2.5, 4, 5.5, 7, 9, 11, 13):
                e = r - step * H
                err = float(np.sqrt(np.mean((e - e.mean()) ** 2)))
                if best is None or err < best:
                    best = err
    return best


def judge(p, st):
    n = len(st)
    want = 0 if p["acc"] == n and n > 1 else p["acc"]
    errs = {k: shape(st, k) for k in range(0, n)}
    if n < 2 or errs[0] is None:
        return None
    k = min(errs, key=lambda q: errs[q])
    return {"want": want, "got": k, "off": round(errs[want] - errs[k], 2), "err": round(errs[want], 2)}


if __name__ == "__main__":
    for f in sys.argv[1:]:
        for line in open(f):
            x = json.loads(line)
            if "error" in x:
                continue
            for p, st in zip(x["phr"], contour(x)):
                j = judge(p, st)
                print(x["text"], x["voice"], p["t"], st, j)
