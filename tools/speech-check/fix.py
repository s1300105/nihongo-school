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

from accent import KANJI, MISREAD, VOWEL, expected, in_kanji, phrases, plain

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


def ways(x, stage):
    """The SSML bodies to try for a doubt: first the two that work most often, then (stage 2) the others, (stage 3) the kana of now with accents, and
(stage 4, for words read wrong) with a full stop."""
    text, say = x["text"].split("・")[0], x["say"]
    esc = html.escape
    if LETTER.match(x["text"]):
        # (the letters' voice never says a sound twice the same way)
        return [esc(say) + "<break time='0ms'/>" * n for n in range(5)] if stage == 1 else []
    want = expected(x["text"], say)
    bad = {d["t"]: d for d in x["d"] if d["k"] == "pitch"}
    kana = lambda ps: plain("".join("".join(p["m"]) for p in ps))  # noqa: E731
    same = kana(phrases(say)) == kana(phrases(text))
    base = text if same and not (say != text and MISREAD.search(text)) else say
    k = in_kanji(base)
    # (a dictionary word is read from its kana: said as written it gets its accent, if it is read so)
    word = text if not KANJI.search(say) and len(want) == 1 else None

    def tag(b, whole):
        """b with the doubtful phrases' accents given: on the words, or on the whole phrase with its particles."""
        ps = want if kana(want) == kana(phrases(b)) and all(p["t"] in b for p in want) else phrases(b)
        body, at = "", 0
        for p in ps:
            i = b.find(p["t"], at)
            if i < 0:
                continue
            q = next((d for d in bad.values() if plain("".join(d["m"])) == plain("".join(p["m"]))), None)
            if q or not bad:
                acc = q["want"] if q else p["ok"][0]
                w, ph = tagged({**p, "ok": [acc]}, whole)
                body += esc(b[at:i]) + f'<phoneme alphabet="sapi" ph="{ph}">{esc(w)}</phoneme>'
                at = i + len(w)
        return body + esc(b[at:]) if at else None

    spoken = {esc(say), esc(text)} if text == say else {esc(say)}
    flat = all(d["want"] in (0, len(d["m"]) - 1) for d in bad.values())
    first = [esc(k), esc(word) if word else None, tag(k, flat)]
    more = [tag(k, not flat), tag(base, False), tag(base, True)]
    if len(want) == 1:
        dot = "" if text[-1:] in "。！？" else "。"
        more = [esc(word or k) + dot, *(t + dot for t in (tag(k, False),) if t), *more]
    if stage == 3:
        # (where the kanji were read another way: what is said for it now, with the accents given)
        s = in_kanji(say)
        return [b for b in dict.fromkeys([tag(s, False), tag(s, True), tag(say, False), tag(say, True), esc(s)]) if b and b not in spoken]
    if stage == 4:
        # (a word said from its kana may lose its first sound, へや as えや: with a full stop, or from the kanji, it does not)
        w = MISREAD.search(text) and say != text and say or text
        ph = tag(say, True) or esc(say)
        return list(dict.fromkeys([esc(w) + "。", esc(w), ph + "。", esc(say) + "。", "、" + esc(w) + "。", f'<prosody rate="-8%">{esc(w)}。</prosody>']))
    first = [b for b in dict.fromkeys(first) if b and b not in spoken]
    return first if stage == 1 else [b for b in dict.fromkeys(more) if b and b not in spoken and b not in first][:4]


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


# The letters' voice may add a breath or a second sound after the letter: only what comes before the first pause is kept
# (the same filter as LETTER_FILTER in apps/web/scripts/speech.ts).
LETTER_FILTER = (
    "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=1:stop_threshold=-45dB:stop_duration=0.05,"
    "afade=t=in:d=0.012,areverse,afade=t=in:d=0.04,areverse,adelay=120,apad=pad_dur=0.15,loudnorm=I=-18:TP=-2"
)


def polish(mp3):
    cmd = ["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-af", LETTER_FILTER, "-ar", "24000", "-ac", "1", "-b:a", "48k", "-f", "mp3", "pipe:1"]
    return subprocess.run(cmd, input=mp3, capture_output=True, check=True).stdout


def main():
    a = argparse.ArgumentParser()
    a.add_argument("doubts")
    a.add_argument("--out", required=True)
    a.add_argument("--round", default="2")
    a.add_argument("--stage", type=int, default=1)
    o = a.parse_args()
    todo = []
    for line in open(o.doubts):
        x = json.loads(line)
        for n, body in enumerate(ways(x, o.stage), {1: 0, 2: 4, 3: 8, 4: 14}[o.stage]):
            path = f"check/r{o.round}/{x['path'][:-4]}-{n}.mp3"
            todo.append({"path": path, "voice": x["voice"], "text": x["text"], "say": x["say"], "of": x["path"], "ssml": body})

    def one(t):
        f = Path(o.out) / t["path"]
        if not f.exists():
            letter = bool(LETTER.match(t["text"]))
            mp3 = speak(t["voice"], t["ssml"], letter)
            if not mp3:
                return None
            if letter:
                mp3 = polish(mp3)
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
