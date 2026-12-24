"""Finds the doubtful recordings in what check.py wrote. Nothing is listened to here, so it can be run again at once.

    python judge.py heard.jsonl... > doubts.jsonl

For each accent phrase the pitch of its morae is read from f0, the place it falls is found, and that is compared with
the accent expected (Open JTalk's, or WORDS below where that is known to be wrong). A phrase is given as doubtful only
where the difference is clear: a peak that comes one mora late (遅下がり) is normal in speech.
"""
import json
import re
import sys
from functools import lru_cache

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


@lru_cache(maxsize=None)
def templates(n, acc, steep):
    """The shapes (low-high-low) an accent can take over n morae, as [shape, mora], and the cost of the odder ones.

    late: the peak comes later than the accent; wide: the fall takes more than a mora; first: the first mora is high
    already (after another phrase); then the step (at least 2.5 semitones) and the slope down over the phrase.
    """
    out, cost = [], []
    for late in (0, 0.5, 1) if acc else (0,):
        for wide in (0, 1, 2, 3, 4) if acc else (0,):
            for first in (0,) if acc == 1 else (0, 0.5, 1):
                h = []
                for i in range(n):
                    over = i + 1 - acc - late if acc else 0  # (how far after the top)
                    v = 1.0 if over <= 0 else max(0.0, 1 - over / (wide + 1)) if wide else 0.5 if over < 1 else 0.0
                    if i == 0:
                        v = float(first) if acc != 1 else 1 - 0.5 * late
                    h.append(v)
                for c in np.arange(0, 3.1 if steep else 1.3, 0.2):
                    for step in (2.5, 4, 5.5, 7, 9, 11, 13):
                        out.append(step * np.array(h) - c * np.arange(n))
                        cost.append(0.2 * first + 0.15 * wide)
    return np.array(out), np.array(cost)


def shape(st, acc, steep=False):
    """How well a phrase fits an accent: the error (semitones) of the nearest shape."""
    known = [i for i, v in enumerate(st) if v is not None]
    if len(known) < 2:
        return None
    all_, cost = templates(len(st), acc, steep)
    e = np.array([st[i] for i in known]) - all_[:, known]
    return float((e.std(axis=1) + cost).min())


HEAVY = "ーンッイ"


def judge(p, st, steep=False):
    """want: the accent expected, got: the one heard (0: no fall), off: how much better (semitones) `got` fits."""
    st = list(st)
    if p["t"][-1] in "かねよ" and len(st) > 2:
        st[-1] = None  # (a question goes up there)
    n = len(st)
    wants = {0 if a == n and n > 1 else a for a in p.get("ok", [p["acc"]])}
    errs = {k: shape(st, k, steep) for k in range(0, n)}
    if n < 2 or errs[0] is None:
        return None
    k = min(errs, key=lambda q: errs[q])
    want = min(wants, key=lambda q: errs[q])
    off = errs[want] - errs[k]
    if want == n - 1 and k == 0:
        off = 0  # (です after a flat word: the す is hardly voiced)
    if k == want + 1 and want and not (want == 1 and p["m"][1] not in HEAVY and st[0] is not None and st[1] is not None and st[1] - st[0] > 3.5):
        off /= 2  # (a peak that comes a mora late)
    return {"want": want, "got": k, "off": round(off, 2), "err": round(errs[want], 2)}


def part(a, b):
    """How many kana what was heard (a) is from the nearest piece of the reading (b)."""
    a, b = plain(a), plain(b)
    row = [0] * (len(b) + 1)
    for i, c in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, d in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (c != d))
    return min(row)


def misread(kana, dec, read):
    """How doubtful the reading is (0: heard as expected).

    Kana Whisper leaves pieces out but writes what it does hear as it sounds; the CTC model hears everything but guesses
    at the kanji (日 is にち to it). So a sentence is doubtful only where a piece Whisper heard is not in the reading.
    """
    dec = kata(dec)
    n = len(plain(read))
    if min(far(kana, read), far(dec, read)) == 0:
        return 0
    if n <= 5:
        return min(far(kana, read), far(dec, read)) / n * 5
    heard = max((k for k in re.split("[、。]", kana)), key=lambda k: part(k, read), default="")
    miss = part(heard, read)
    return 0 if miss <= 1 or far(dec, read) / n < 0.12 else miss / max(5, len(plain(heard))) * 5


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
    off = misread(x["kana"], x["dec"], read)
    if off:
        out.append({"k": "read", "off": round(off, 2), "a": x["kana"], "b": x["dec"]})
    for i, (p, st) in enumerate(zip(x["phr"], contour(x))):
        if x["text"].startswith("〜") or x["text"].endswith("〜"):
            break  # (a suffix or prefix on its own has no accent of its own)
        if p["w"][0]["pos"] in ("助詞", "助動詞") or p["w"][0]["s"] in ("の", "こと", "いる", "い"):
            continue
        # (the voice of keita goes down fast at the end of what it says)
        last = i == len(x["phr"]) - 1 or p.get("end")
        j = judge(p, st, x["voice"] == "keita" and last)
        # (greetings and names of keita go down to the end: that is how he speaks)
        least = 2.5 if x["voice"] == "keita" and last and j and not j["want"] else 0.8
        if j and j["got"] != j["want"] and j["off"] >= least:
            out.append({"k": "pitch", "i": i, "t": p["t"], "w": p["w"][0]["s"], "m": p["m"], "st": st, **j})
        # A word on its own is what a learner copies: the high first mora must be heard as high (ツ＼ナ, ミ＼カン).
        # In a sentence that is not asked, only that the voice falls after the accent at all (バンゴ＼ーワ).
        if j and not any(d["k"] == "pitch" and d["i"] == i for d in out) and len(set(p["ok"])) == 1:
            k, weak = p["ok"][0], 0
            if len(x["phr"]) == 1 and k == 1 and len(st) in (2, 3) and st[0] is not None and st[1] is not None:
                weak = (2 - st[0] + st[1]) / 4 if len(st) == 2 else (st[1] - st[0]) / 3 - 1
            elif 0 < k < len(st) - 1 and None not in st[k - 1 : k + 2]:
                weak = (2 - max(st[k - 1], st[k]) + min(v for v in st[k:] if v is not None)) / 4
            if weak > 0:
                out.append({"k": "pitch", "i": i, "t": p["t"], "w": p["w"][0]["s"], "m": p["m"], "st": st, "want": k, "got": 0, "off": round(1.2 + weak, 2), "err": 0, "weak": 1})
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
