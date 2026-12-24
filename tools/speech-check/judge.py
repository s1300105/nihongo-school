"""Finds the doubtful recordings in what check.py wrote. Nothing is listened to here, so it can be run again at once.

    python judge.py heard.jsonl... > doubts.jsonl

For each accent phrase the pitch of its morae is read from f0, the place it falls is found, and that is compared with
the accent expected (Open JTalk's, or WORDS below where that is known to be wrong). A phrase is given as doubtful only
where the difference is clear: a peak that comes one mora late (遅下がり) is normal in speech.
"""
import json
import re
import sys

import numpy as np

from accent import expected, plain


def kata(s):
    return "".join(chr(ord(c) + 96) if "ぁ" <= c <= "ゖ" else c for c in s)


def far(a, b):
    """How many kana apart two readings are."""
    a, b = plain(a), plain(b)
    row = list(range(len(b) + 1))
    for i, c in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, d in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (c != d))
    return row[-1]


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


def shape(st, acc, steep=False):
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
        for c in np.arange(0, 3.1 if steep else 1.3, 0.2):
            r = y + c * np.array(known)
            H = A[:, 1]
            for step in (2.5, 4, 5.5, 7, 9, 11, 13):
                e = r - step * H
                err = float(np.sqrt(np.mean((e - e.mean()) ** 2)))
                if best is None or err < best:
                    best = err
    return best


def judge(p, st, steep=False):
    """want: the accent expected, got: the one heard (0: no fall), off: how much better (semitones) `got` fits."""
    n = len(st)
    wants = {0 if a == n and n > 1 else a for a in p.get("ok", [p["acc"]])}
    errs = {k: shape(st, k, steep) for k in range(0, n)}
    if n < 2 or errs[0] is None:
        return None
    k = min(errs, key=lambda q: errs[q])
    want = min(wants, key=lambda q: errs[q])
    off = errs[want] - errs[k]
    if k == want + 1 and want and not (want == 1 and st[0] is not None and st[1] is not None and st[1] - st[0] > 3.5):
        off /= 2  # (a peak that comes a mora late)
    return {"want": want, "got": k, "off": round(off, 2), "err": round(errs[want], 2)}


def regroup(x, want):
    """x with its phrases cut as in `want` (the same morae, other phrases)."""
    at = [t for p in x["phr"] for t in p["at"]]
    out, i = [], 0
    for p in want:
        out.append({**p, "at": at[i : i + len(p["m"])]})
        i += len(p["m"])
    return {**x, "phr": out}


def doubts(x):
    """What is wrong with a recording: [{ k: kind, ... }], the worst first."""
    out = []
    want = expected(x["text"], x["say"])
    if sum(len(p["m"]) for p in want) == sum(len(p["m"]) for p in x["phr"]):
        x = regroup(x, want)
    read = "".join("".join(p["m"]) for p in x["phr"])
    n = max(1, len(plain(read)))
    miss, miss2 = far(x["kana"], read), far(kata(x["dec"]), read)
    if min(miss, miss2) > 0 and (min(miss, miss2) / n > 0.12 or n < 6):
        out.append({"k": "read", "off": round(min(miss, miss2) / n * 5, 2), "a": x["kana"], "b": x["dec"]})
    for i, (p, st) in enumerate(zip(x["phr"], contour(x))):
        if x["text"].startswith("〜") or x["text"].endswith("〜"):
            break  # (a suffix or prefix on its own has no accent of its own)
        # (the voice of keita goes down fast at the end of what it says)
        last = i == len(x["phr"]) - 1 or p.get("end")
        j = judge(p, st, x["voice"] == "keita" and last)
        # (greetings and names of keita go down to the end: that is how he speaks)
        least = 2.5 if x["voice"] == "keita" and last and j and not j["want"] else 0.8
        if j and j["got"] != j["want"] and j["off"] >= least:
            out.append({"k": "pitch", "i": i, "t": p["t"], "m": p["m"], "st": st, **j})
    if x["lead"] is None:
        out.append({"k": "silent", "off": 9})
    else:
        if x["tail"] < 0.02:
            out.append({"k": "cut", "off": 2, "tail": x["tail"]})
        if x["lead"] > 0.8 or x["tail"] > 1.5:
            out.append({"k": "silence", "off": 1, "lead": x["lead"], "tail": x["tail"]})
        if x["gap"] > (1.3 if re.search(r"[。！？!?]", x["say"][:-1]) else 0.75):
            out.append({"k": "gap", "off": 1, "gap": x["gap"]})
        if x["rms"] < -32 or x["rms"] > -12:
            out.append({"k": "loud", "off": 1, "rms": x["rms"]})
        mora = (x["dur"] - x["lead"] - x["tail"] - x["gap"]) / max(1, sum(len(p["m"]) for p in x["phr"]))
        if len(x["phr"]) and not 0.07 < mora < (0.45 if n < 3 else 0.32):
            out.append({"k": "speed", "off": 1, "mora": round(mora, 3)})
    return sorted(out, key=lambda d: -d["off"])


if __name__ == "__main__":
    for f in sys.argv[1:]:
        for line in open(f):
            x = json.loads(line)
            d = [{"k": "error", "off": 9, "e": x["error"]}] if "error" in x else doubts(x)
            if d:
                print(json.dumps({**{k: x[k] for k in ("path", "voice", "text", "say")}, "d": d}, ensure_ascii=False))
