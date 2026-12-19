"""Make a 6.5-second town arrival from two 84-frame shots."""

import argparse
import os
from pathlib import Path
import subprocess
import wave

import numpy as np

FF = os.environ.get("FFMPEG", "ffmpeg")
RATE = 48000
OUT = Path(__file__).resolve().parents[2] / "apps/web/public/movies"
# Original pentatonic cues. A wooden attack, soft string harmonics and a short room tail.
NOTES = {
    3: (62, 69, 74, 76, 81, 76, 74),
    4: (67, 69, 74, 79, 76, 74, 67),
    5: (62, 67, 69, 72, 74, 69, 62),
    6: (69, 67, 64, 62, 67, 64, 62),
    7: (64, 69, 72, 76, 72, 69, 64),
    8: (62, 64, 69, 74, 81, 79, 74),
}


def cue(town, path):
    time = np.arange(round(6.5 * RATE)) / RATE
    mix = np.zeros((len(time), 2))
    for i, (start, note) in enumerate(zip((0.14, 0.65, 1.17, 2.18, 3.28, 3.8, 4.6), NOTES[town])):
        t = np.maximum(time - start, 0)
        phase = 2 * np.pi * 440 * 2 ** ((note - 69) / 12) * t
        tone = np.sin(phase) + 0.32 * np.sin(phase * 2.01) * np.exp(-5 * t)
        tone += 0.16 * np.sin(phase * 3.99) * np.exp(-14 * t)
        if i in (0, 4, 6):
            tone += 0.52 * np.sin(phase / 2) * np.exp(-0.4 * t)
        tone *= (1 - np.exp(-170 * t)) * np.exp(-2.6 * t)
        mix += tone[:, None] * np.array([0.92, 1.0][:: (-1) ** i])
    for delay, gain in [(0.081, 0.15), (0.153, 0.09), (0.317, 0.04)]:
        n = round(delay * RATE)
        mix[n:] += gain * mix[:-n, ::-1]
    mix *= np.clip((6.5 - time[:, None]) * 2, 0, 1)
    with wave.open(str(path), "wb") as out:
        out.setparams((2, 2, RATE, 0, "NONE", ""))
        out.writeframes((mix * (7200 / np.max(np.abs(mix)))).astype("<i2").tobytes())


def ffmpeg(*args):
    subprocess.run([FF, "-nostdin", "-v", "error", "-y", *args], check=True)


def finish(folder, town):
    music = folder / f"{town}.wav"
    cue(town, music)
    for suffix in ("", "-portrait"):
        name = f"town-{town}{suffix}"
        frames = folder / name
        if not all((frames / f"{i:03d}.jpg").is_file() for i in range(168)):
            raise ValueError(f"Missing frames in {frames}")
        mp4 = OUT / (name + ".mp4")
        poster = OUT / (name + ".jpg")
        # Twelve frames of overlap. Keep the split inputs at identical time bases.
        graph = (
            "[0:v]scale=in_range=full:out_range=limited:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv444p,split[a][b];"
            "[a]trim=end_frame=84,setpts=PTS-STARTPTS[first];"
            "[b]trim=start_frame=84:end_frame=168,setpts=PTS-STARTPTS[last];"
            "[first][last]xfade=transition=fade:duration=0.5:offset=3,format=yuv420p[v]"
        )
        ffmpeg(
            "-framerate",
            "24",
            "-i",
            frames / "%03d.jpg",
            "-i",
            music,
            "-filter_complex_threads",
            "3",
            "-filter_complex",
            graph,
            "-map",
            "[v]",
            "-map",
            "1:a",
            "-c:v",
            "libx264",
            "-threads",
            "6",
            "-color_range",
            "tv",
            "-colorspace",
            "bt709",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-profile:v",
            "high",
            "-preset",
            "slow",
            "-crf",
            "26",
            "-movflags",
            "+faststart",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-ac",
            "2",
            mp4,
        )
        ffmpeg(
            "-i",
            mp4,
            "-frames:v",
            "1",
            "-vf",
            "scale=iw*2/3:ih*2/3:flags=lanczos:out_color_matrix=bt601",
            "-q:v",
            "4",
            poster,
        )
        if mp4.stat().st_size > 20_000_000:
            raise ValueError(f"{name} exceeds the size budget")
        print(name, mp4.stat().st_size, poster.stat().st_size, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("town", nargs="+", type=int, choices=NOTES)
    args = parser.parse_args()
    for number in args.town:
        finish(args.folder, number)
