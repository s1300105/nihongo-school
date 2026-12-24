"""Listens to the lesson recordings by machine: what is heard (two models), the pitch of each mora, cut-offs and gaps.

    python check.py --list list.jsonl --shard 3 --of 14 --whisper <ctranslate2 folder> --out out.jsonl [--from <folder>]

The list has one recording a line: { path, voice, text, say } (apps/web: scripts/speech.ts --list). The recordings are
read from the public "speech" bucket, or from --from. Each line of the output is the same with
  kana, lp      what kana-whisper hears, and how sure it is (mean log probability)
  dec, sc       what the hiragana CTC model hears, and how well the expected reading fits (log probability a frame)
  phr           the accent phrases expected: { t: text, m: morae, acc: nucleus (0 = flat), at: [start of each mora, s] }
  f0            the pitch every 10 ms in tenths of a semitone over 100 Hz (0 where there is no voice)
  dur, lead, tail, gap, peak, rms   seconds of sound, of silence before, after and inside; loudness (dBFS)
It judges nothing: judge.py does.
"""
import argparse, json, re, subprocess, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import ctranslate2
import numpy as np
import parselmouth
import pyopenjtalk
import torch
from faster_whisper import WhisperModel
from faster_whisper.tokenizer import Tokenizer
from huggingface_hub import hf_hub_download
from transformers import Wav2Vec2ForCTC

BUCKET = "https://juisviyadgpcpqgxukog.supabase.co/storage/v1/object/public/speech/"
CTC = "vumichien/wav2vec2-large-xlsr-japanese-hiragana"
SR = 16000

VOWEL = {}
for vowel, row in zip("アイウエオ", ["アカサタナハマヤラワガザダバパァャヮ", "イキシチニヒミリギジヂビピィ", "ウクスツヌフムユルグズヅブプゥュヴ", "エケセテネヘメレゲゼデベペェ", "オコソトノホモヨロヲゴゾドボポォョ"]):
    for c in row:
        VOWEL[c] = vowel


def hiragana(s):
    return "".join(chr(ord(c) - 96) if "ァ" <= c <= "ヶ" else c for c in s)


def phrases(text):
    """The accent phrases of a text, as Open JTalk reads it."""
    out = []
    for n in pyopenjtalk.run_frontend(text):
        if n["mora_size"] == 0:
            out.append(None)
            continue
        morae = re.findall(r".[ァィゥェォャュョヮ]?", n["pron"].replace("’", ""))
        if n["chain_flag"] == 1 and out and out[-1]:
            out[-1]["m"] += morae
            out[-1]["t"] += n["string"]
        else:
            out.append({"t": n["string"], "m": morae, "acc": n["acc"]})
    return [p for p in out if p]


def plain(kana):
    """Kana with long vowels, particles and small differences of writing made the same, for comparing."""
    out = ""
    for c in re.sub(r"[^ァ-ヺー]", "", kana.replace("ヲ", "オ").replace("ヂ", "ジ").replace("ヅ", "ズ")):
        v = VOWEL.get(out[-1]) if out else None
        if c == "ー" and v:
            c = v
        if (c, v) in (("ウ", "オ"), ("イ", "エ")):
            c = v
        out += c
    return out


def far(a, b):
    """How many kana apart two readings are."""
    a, b = plain(a), plain(b)
    row = list(range(len(b) + 1))
    for i, c in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, d in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (c != d))
    return row[-1]


def align(lp, ids, blank):
    """The best path of a CTC model through the expected letters: the first frame of each, and the mean score."""
    frames = lp.shape[0]
    e = [blank]
    for i in ids:
        e += [i, blank]
    n = len(e)
    skip = np.array([s > 1 and e[s] != blank and e[s] != e[s - 2] for s in range(n)])
    score = np.full(n, -1e9)
    score[0], score[1] = lp[0, blank], lp[0, e[1]]
    back = np.zeros((frames, n), dtype=np.int8)
    emit = lp[:, e]
    for t in range(1, frames):
        one = np.concatenate([[-1e9], score[:-1]])
        two = np.where(skip, np.concatenate([[-1e9, -1e9], score[:-2]]), -1e9)
        stack = np.stack([score, one, two])
        back[t] = stack.argmax(0)
        score = stack.max(0) + emit[t]
    s = n - 1 if score[-1] > score[-2] else n - 2
    best = float(score[s]) / frames
    first = [None] * len(ids)
    for t in range(frames - 1, -1, -1):
        if s % 2:
            first[s // 2] = t
        s -= back[t, s]
    return first, best


class Checker:
    def __init__(self, whisper, threads):
        torch.set_num_threads(threads)
        self.whisper = whisper and WhisperModel(whisper, device="cpu", compute_type="int8", cpu_threads=threads)
        if whisper:
            self.tokens = Tokenizer(self.whisper.hf_tokenizer, True, task="transcribe", language="ja")
            self.prompt = [*self.tokens.sot_sequence, self.tokens.no_timestamps]
        self.vocab = json.load(open(hf_hub_download(CTC, "vocab.json")))
        self.letters = {v: k for k, v in self.vocab.items()}
        self.ctc = Wav2Vec2ForCTC.from_pretrained(CTC).eval()
        self.blank = self.ctc.config.pad_token_id

    def hear(self, a, window=10):
        a = np.pad(a, (SR, 0))  # (without a second of silence first, it leaves out the beginning)
        n = max(window, len(a) // SR + 3) * SR  # (a window of 5 s makes it repeat itself)
        x = self.whisper.feature_extractor(np.pad(a, (0, n - len(a))), padding=0)[:, : n // 160]
        r = self.whisper.model.generate(ctranslate2.StorageView.from_array(np.ascontiguousarray(x[None].astype(np.float32))), [self.prompt], beam_size=5, return_scores=True, max_length=120)[0]
        return self.tokens.decode(r.sequences_ids[0]).strip(), round(r.scores[0], 3)

    def hear_well(self, a, on, want):
        """Kana Whisper sometimes leaves out what comes before a pause. When it hears other than expected, it listens
        again: to each piece between pauses, and with its full 30 s window. The one nearest to the expected is kept."""
        heard = [self.hear(a)]
        if far(heard[0][0], want):
            cuts = [int(i) for i in np.where(np.diff(on) > 20)[0]]  # (100 ms of silence)
            if cuts:
                edges = [on[0], *[(on[i] + on[i + 1]) // 2 for i in cuts], on[-1]]
                parts = [self.hear(a[max(0, b * 80 - 2400) : e * 80 + 2400]) for b, e in zip(edges, edges[1:])]
                heard.append(("、".join(p[0] for p in parts), min(p[1] for p in parts)))
            if far(heard[-1][0], want):
                heard.append(self.hear(a, 30))
        return min(heard, key=lambda h: far(h[0], want))

    def check(self, x, mp3):
        a = np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], input=mp3, capture_output=True).stdout, dtype=np.float32)
        phr = phrases(x["say"])
        morae = [c for p in phr for c in p["m"]]
        db = 20 * np.log10(np.sqrt(np.convolve(a**2, np.ones(160) / 160, "same"))[::80] + 1e-9)  # (every 5 ms)
        on = np.where(db > -45)[0]
        kana, sure = self.hear_well(a, on, "".join(morae)) if len(on) and self.whisper else ("", None)
        ids, of = [], []
        for i, m in enumerate(morae):
            for c in m:
                if c == "ー":
                    c = VOWEL.get(morae[i - 1][-1], "ウ") if i else "ア"
                k = self.vocab.get(hiragana(c))
                if k is not None:
                    ids.append(k)
                    of.append(i)
        z = torch.tensor((a - a.mean()) / (a.std() + 1e-7))[None]
        with torch.no_grad():
            lp = torch.log_softmax(self.ctc(z).logits[0], -1).numpy()
        frame = lp.argmax(1)
        dec = "".join(self.letters[k] for j, k in enumerate(frame) if k != self.blank and (j == 0 or frame[j - 1] != k)).replace("|", "")
        at, fit = [None] * len(morae), None
        if ids and lp.shape[0] > 2 * len(ids):
            first, fit = align(lp, ids, self.blank)
            for i, t in reversed(list(zip(of, first))):
                at[i] = None if t is None else round(t * 0.02, 2)
        i = 0
        for p in phr:
            p["at"] = at[i : i + len(p["m"])]
            i += len(p["m"])
        low, high = (60, 300) if x["voice"] == "keita" else (110, 480)
        f0 = parselmouth.Sound(a.astype(float), SR).to_pitch(0.01, low, high)
        hz = f0.selected_array["frequency"]
        lead0 = int(round(f0.xs()[0] / 0.01))
        run = gap = 0
        for d in db[on[0] : on[-1]] if len(on) else []:
            run = run + 1 if d < -45 else 0
            gap = max(gap, run)
        return {
            **x, "kana": kana, "lp": sure, "dec": dec, "sc": None if fit is None else round(fit, 3), "phr": phr,
            "f0": [0] * lead0 + [int(round(120 * np.log2(h / 100))) or 1 if h > 0 else 0 for h in hz],
            "dur": round(len(a) / SR, 2), "lead": round(on[0] * 0.005, 2) if len(on) else None, "tail": round(len(a) / SR - on[-1] * 0.005, 2) if len(on) else None,
            "gap": round(gap * 0.005, 2), "peak": round(float(np.abs(a).max()), 3), "rms": round(float(10 * np.log10(np.mean(a**2) + 1e-12)), 1),
        }


def fetch(x, folder):
    if folder:
        return (Path(folder) / x["path"]).read_bytes()
    for attempt in range(5):
        try:
            return urllib.request.urlopen(BUCKET + x["path"] + f"?v={int(time.time())}", timeout=30).read()
        except Exception as e:  # noqa: BLE001
            if attempt == 4:
                raise
            time.sleep(2 * (attempt + 1))


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--list", required=True)
    p.add_argument("--shard", type=int, default=0)
    p.add_argument("--of", type=int, default=1)
    p.add_argument("--whisper", help="left out: only the CTC model listens (about 5 times as fast)")
    p.add_argument("--from", dest="folder")
    p.add_argument("--threads", type=int, default=4)
    p.add_argument("--out", required=True)
    o = p.parse_args()
    todo = [json.loads(line) for line in open(o.list)][o.shard :: o.of]
    checker = Checker(o.whisper, o.threads)
    started = time.time()
    with ThreadPoolExecutor(4) as pool, open(o.out, "w") as out:
        for start in range(0, len(todo), 64):  # (a few fetched ahead)
            part = todo[start : start + 64]
            for x, got in zip(part, [pool.submit(fetch, x, o.folder) for x in part]):
                try:
                    r = checker.check(x, got.result())
                except Exception as e:  # noqa: BLE001
                    r = {**x, "error": repr(e)}
                out.write(json.dumps(r, ensure_ascii=False) + "\n")
            print(f"{start + len(part)}/{len(todo)} {time.time() - started:.0f}s", file=sys.stderr, flush=True)


if __name__ == "__main__":
    main()
