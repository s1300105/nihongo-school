"""Makes other ways of saying the doubtful recordings (what judge.py wrote), to be checked like the rest.

    python fix.py doubts.jsonl --out <folder> [--round 2]

For each doubt a few SSML bodies are tried: the text in its kanji (the voice knows an accent from kanji, not from
kana), and the doubtful words with their accent given (<phoneme alphabet="sapi">). They are written to
<folder>/check/r<round>/<voice>/<key>-<n>.mp3 with <folder>/list.jsonl for check.py; choose.py takes the best.
The Azure key is added by the session's proxy.
"""
import argparse
import html
import json
import os
import re
import subprocess
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from accent import KANJI, VOWEL, expected, in_kanji, phrases

VOICES = {"nanami": "ja-JP-NanamiNeural", "keita": "ja-JP-KeitaNeural", "aoi": "ja-JP-AoiNeural"}
LETTER = re.compile(r"^[ぁ-ゖァ-ヺ]$")
PARTICLES = ("助詞", "助動詞", "記号")


def spelled(m, acc):
    """Morae as Azure's sapi alphabet writes them: no long mark, ' after the accent, + for none."""
    out = ""
    for i, c in enumerate(m, 1):
        out += c.replace("ー", VOWEL.get(out.rstrip("'")[-1:], "ウ")) if c == "ー" else c
        if i == acc:
            out += "'"
    return out + ("" if acc else "+")


def tagged(p, whole=False):
    """The phrase's words that carry the accent, as (written, ph); the particles after them stay outside."""
    words = p["w"]
    n = len(words) if whole else next((i for i, w in enumerate(words) if i and w["pos"] in PARTICLES), len(words))
    m = [c for w in words[:n] for c in w["m"]]
    acc = p["ok"][0]
    return "".join(w["s"] for w in words[:n]), spelled(m, acc if acc <= len(m) else 0)


def ways(x):
    """The SSML bodies to try for a doubt."""
    text, say = x["text"].split("・")[0], x["say"]
    esc = html.escape
    want = expected(x["text"], say)
    same = "".join("".join(p["m"]) for p in phrases(say)) == "".join("".join(p["m"]) for p in phrases(text))
    base = text if same or not KANJI.search(say) and len(phrases(text)) == len(want) == 1 else say
    out = []
    if LETTER.match(x["text"]):
        return [esc(say)] * 5  # (the letters' voice never says a sound twice the same way)
    bad = {d["t"] for d in x["d"] if d["k"] == "pitch"}
    if same:
        out.append(esc(text))
    k = in_kanji(base)
    if k != base:
        out.append(esc(k))
    for b in dict.fromkeys([k, base]):
        for whole in (False, True):
            body, at = "", 0
            for p in want if b == base else phrases(b):
                if bad and p["t"] not in bad and b == base:
                    continue
                if b != base and "".join(p["m"]) not in {"".join(q["m"]) for q in want if q["t"] in bad}:
                    continue
                word, ph = tagged(p if b == base else {**p, "ok": next(q["ok"] for q in want if q["m"] == p["m"])}, whole)
                i = b.find(word, at)
                if i < 0:
                    continue
                body += esc(b[at:i]) + f'<phoneme alphabet="sapi" ph="{ph}">{esc(word)}</phoneme>'
                at = i + len(word)
            if at:
                out.append(body + esc(b[at:]))
    if not bad:
        out += [esc(say) + ("" if say[-1:] in "。！？" else "。"), esc(say)]
    elif len(want) == 1 and out:
        out.append(out[-1] + ("" if text[-1:] in "。！？" else "。"))
    return list(dict.fromkeys(out))[:6]


def speak(voice, body, letter=False):
    if voice == "aoi" and "<prosody" not in body:
        body = f'<prosody rate="-10%">{body}</prosody>'
    name = "ja-JP-Nanami:DragonHDLatestNeural" if letter else VOICES[voice]
    ssml = f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ja-JP"><voice name="{name}">{body}</voice></speak>'
    head = {"Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "nihongo-speech"}
    if os.environ.get("AZURE_SPEECH_KEY"):
        head["Ocp-Apim-Subscription-Key"] = os.environ["AZURE_SPEECH_KEY"]
    for n in range(8):
        try:
            return urllib.request.urlopen(urllib.request.Request("https://japaneast.tts.speech.microsoft.com/cognitiveservices/v1", ssml.encode(), head), timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code == 400:
                return None
            time.sleep(3 * (n + 1))
        except OSError:
            time.sleep(3 * (n + 1))
    raise RuntimeError(f"Azure gave nothing for {body}")


def main():
    a = argparse.ArgumentParser()
    a.add_argument("doubts")
    a.add_argument("--out", required=True)
    a.add_argument("--round", type=int, default=2)
    o = a.parse_args()
    todo = []
    for line in open(o.doubts):
        x = json.loads(line)
        for n, body in enumerate(ways(x)):
            path = f"check/r{o.round}/{x['path'][:-4]}-{n}.mp3"
            todo.append({"path": path, "voice": x["voice"], "text": x["text"], "say": x["say"], "of": x["path"], "ssml": body})

    def one(t):
        f = Path(o.out) / t["path"]
        if not f.exists():
            mp3 = speak(t["voice"], t["ssml"], bool(LETTER.match(t["text"])))
            if not mp3:
                return None
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(mp3)
        return t

    with ThreadPoolExecutor(8) as pool:
        done = [t for t in pool.map(one, todo) if t]
    with open(Path(o.out) / "list.jsonl", "w") as f:
        for t in done:
            f.write(json.dumps(t, ensure_ascii=False) + "\n")
    print(len(done), "of", len(todo), "made,", sum(len(t["ssml"]) for t in done), "characters")


if __name__ == "__main__":
    main()
