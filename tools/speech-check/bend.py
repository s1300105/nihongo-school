"""Moves the pitch of a recording to the right accent, where no way of asking the voice for it helps.

    python bend.py heard.jsonl --from <folder> --out <folder>

For each recording check.py heard (with the mp3 in --from), the phrases judge.py doubts are taken, and the pitch of their
morae is moved to where the accent expected has it (Praat's overlap-add: the voice, the timing and the small movements of
the pitch stay). Only as far as judge.py needs to doubt it no more: half of the way is tried first. What comes out is
<folder>/<path>, and <folder>/bent.jsonl says how far it was moved (semitones). Take the way of saying it that needs the
least: over 10 semitones or so it may sound pressed.

A bent recording is only a file: scripts/speech.ts would make it again without this.
"""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
import parselmouth
from parselmouth.praat import call

from accent import expected
from judge import contour, doubts, regroup

SR = 24000


def samples(mp3):
    cmd = ["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, input=mp3, capture_output=True, check=True).stdout, np.float32).astype(float)


def encoded(a):
    cmd = ["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "pipe:0", "-b:a", "48k", "-f", "mp3", "pipe:1"]
    return subprocess.run(cmd, input=np.clip(a, -0.99, 0.99).astype(np.float32).tobytes(), capture_output=True, check=True).stdout


def pitch(mp3, voice):
    """The pitch as check.py writes it (f0)."""
    f = parselmouth.Sound(samples(mp3), SR).to_pitch(0.01, *((60, 300) if voice == "keita" else (110, 480)))
    hz = f.selected_array["frequency"]
    return [0] * int(round(f.xs()[0] / 0.01)) + [int(round(120 * np.log2(h / 100))) or 1 if h > 0 else 0 for h in hz]


def target(st, acc):
    """Where each mora should be (semitones), near where it is now, for the accent acc (0: flat)."""
    known = [v for v in st if v is not None]
    n = len(st)
    if acc == 0:
        top = np.percentile([v for v in st[1:] if v is not None] or known, 75)
        out = [top - 0.35 * (i - 1) for i in range(n)]
        if n > 1:
            out[0] = max(st[0], out[1] - 8) if st[0] is not None and st[0] < out[1] - 2 else out[1] - 3
        return out
    top = max(known)
    low = min(top - 6, np.percentile(known, 20))
    return [(top if i or acc == 1 else top - 4) if i < acc else max(low, top - 5.5 - 1.2 * (i - acc)) for i in range(n)]


def curves(x, found):
    """For each doubtful phrase, times and how far to move the pitch there; and the furthest of all."""
    want = expected(x["text"], x["say"])
    if sum(len(p["m"]) for p in want) == sum(len(p["m"]) for p in x["phr"]):
        x = regroup(x, want)
    starts = [t for p in x["phr"] for t in p["at"] if t is not None]
    end = x["dur"] - (x["tail"] or 0)
    rows = contour(x)
    out, most = [], 0
    for d in found:
        p, st = x["phr"][d["i"]], rows[d["i"]]
        moves = [(t, None if v is None else w - v) for t, v, w in zip(p["at"], st, target(st, d["want"])) if t is not None]
        known = [i for i, (_, m) in enumerate(moves) if m is not None]
        if not known:
            continue
        by = np.interp(range(len(moves)), known, [moves[i][1] for i in known])
        most = max(most, float(np.abs(by).max()))
        times, steps = [moves[0][0] - 0.02], [by[0]]
        for (t, _), m in zip(moves, by):
            stop = min(min((u for u in starts if u > t), default=end), t + 0.32)
            times += [t + (stop - t) * 0.35, t + (stop - t) * 0.9]
            steps += [m, m]
        out.append(([*times, stop + 0.04], [*steps, 0]))
    return out, most


def bend(mp3, voice, moved, power=1.0):
    sound = parselmouth.Sound(samples(mp3), SR)
    whole = call(sound, "To Manipulation", 0.01, *((60, 320) if voice == "keita" else (100, 520)))
    old, new = call(whole, "Extract pitch tier"), call("Create PitchTier", "new", 0, sound.duration)
    for i in range(1, call(old, "Get number of points") + 1):
        t, hz = call(old, "Get time from index", i), call(old, "Get value at index", i)
        by = sum(np.interp(t, times, steps) for times, steps in moved if times[0] <= t <= times[-1])
        call(new, "Add point", t, float(hz * 2 ** (by * power / 12)))
    call([new, whole], "Replace pitch tier")
    return encoded(call(whole, "Get resynthesis (overlap-add)").values[0])


def off(found):
    return max((d["off"] for d in found if d["k"] == "pitch"), default=0)


def best(x, mp3, least=0.6, enough=0.4, judged=doubts):
    """The recording bent as little as clears its doubts: { mp3, moved, off }, or None if there is nothing to bend."""
    moved, most = curves(x, [d for d in judged(x) if d["k"] == "pitch" and d["off"] >= least])
    if not moved:
        return None
    tried = []
    for power in (0.5, 0.65, 0.8, 1):
        out = bend(mp3, x["voice"], moved, power)
        tried.append({"mp3": out, "moved": round(most * power, 1), "off": off(judged({**x, "f0": pitch(out, x["voice"])}))})
        if tried[-1]["off"] < enough:
            return tried[-1]
    return min(tried, key=lambda t: t["off"])


def main():
    a = argparse.ArgumentParser()
    a.add_argument("heard")
    a.add_argument("--from", dest="folder", required=True)
    a.add_argument("--out", required=True)
    o = a.parse_args()
    Path(o.out).mkdir(parents=True, exist_ok=True)
    with open(Path(o.out) / "bent.jsonl", "w", encoding="utf-8") as log:
        for line in open(o.heard, encoding="utf-8"):
            x = json.loads(line)
            r = None if "error" in x else best(x, (Path(o.folder) / x["path"]).read_bytes())
            if r:
                f = Path(o.out) / x["path"]
                f.parent.mkdir(parents=True, exist_ok=True)
                f.write_bytes(r["mp3"])
                log.write(json.dumps({"path": x["path"], "text": x["text"], "moved": r["moved"], "off": r["off"]}, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
