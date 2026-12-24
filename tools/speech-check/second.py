"""Listens to the recordings with two more models, which write ordinary Japanese: a second opinion on the readings.

    python second.py --list list.jsonl --shard 3 --of 14 --out out.jsonl [--from <folder>]

check.py asks models that write kana; these (ReazonSpeech k2 and SenseVoice) write kanji and know which sentences are
likely, so they mishear other things. Each line of the output has what they wrote ("rz", "sv") and how many kana the
nearest of the two readings is from what should be said ("far", of "n"). Short words are often misheard: a recording is
only doubtful where these models and those of check.py agree that something else is said.
"""
import argparse, json, subprocess, time

import numpy as np
import pyopenjtalk
import sherpa_onnx
from huggingface_hub import hf_hub_download

from accent import expected, plain
from check import BUCKET, SR, far, fetch

REAZON = "reazon-research/reazonspeech-k2-v2"
SENSE = "csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17"


def models(threads):
    rz = {k: hf_hub_download(REAZON, f"{k}-epoch-99-avg-1{q}.onnx") for k, q in (("encoder", ".int8"), ("decoder", ""), ("joiner", ".int8"))}
    return {
        "rz": sherpa_onnx.OfflineRecognizer.from_transducer(**rz, tokens=hf_hub_download(REAZON, "tokens.txt"), num_threads=threads, decoding_method="modified_beam_search"),
        "sv": sherpa_onnx.OfflineRecognizer.from_sense_voice(hf_hub_download(SENSE, "model.int8.onnx"), hf_hub_download(SENSE, "tokens.txt"), num_threads=threads, language="ja", use_itn=False),
    }


def samples(mp3):
    a = np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], input=mp3, capture_output=True).stdout, dtype=np.float32)
    quiet = np.zeros(SR * 4 // 5, dtype=np.float32)  # (they lose the first sound without it)
    return np.concatenate([quiet, a, quiet])


def read(text):
    return "".join(w["pron"].replace("’", "") for w in pyopenjtalk.run_frontend(text) if w["pos"] != "記号") if text else ""


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--list", required=True)
    p.add_argument("--shard", type=int, default=0)
    p.add_argument("--of", type=int, default=1)
    p.add_argument("--from", dest="folder")
    p.add_argument("--threads", type=int, default=4)
    p.add_argument("--out", required=True)
    a = p.parse_args()
    todo = [json.loads(l) for l in open(a.list, encoding="utf-8")][a.shard :: a.of]
    ears = models(a.threads)
    start = time.time()
    with open(a.out, "w", encoding="utf-8") as out:
        for i, x in enumerate(todo):
            try:
                sound = samples(fetch(x, a.folder))
            except Exception as e:  # noqa: BLE001 (one lost recording must not stop the rest)
                out.write(json.dumps({**x, "error": str(e)}, ensure_ascii=False) + "\n")
                continue
            want = "".join("".join(p["m"]) for p in expected(x["text"], x["say"]))
            r = dict(x)
            for k, ear in ears.items():
                s = ear.create_stream()
                s.accept_waveform(SR, sound)
                ear.decode_stream(s)
                r[k] = s.result.text
            r["n"] = len(plain(want))
            r["far"] = min(far(read(r[k]), want) for k in ears)
            out.write(json.dumps(r, ensure_ascii=False) + "\n")
            if i % 500 == 499:
                print(i + 1, "of", len(todo), round(time.time() - start), "s", flush=True)


if __name__ == "__main__":
    main()
