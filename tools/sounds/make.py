"""Makes the lesson sound effects (apps/web/public/sounds/*.mp3): soft marimba and bell tones with a little room
echo, so they sound like instruments rather than beeps. Ours (no licence to track). Needs numpy and ffmpeg.

  python3 tools/sounds/make.py
"""

import os
import subprocess
import tempfile
import wave

import numpy as np

RATE = 44100
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "apps", "web", "public", "sounds")


def note(freq, length, partials, decay, attack=0.004, bend=0.0):
    """One struck note: partials are (ratio, level, decay factor); each fades on its own, high ones faster."""
    t = np.arange(int(RATE * length)) / RATE
    f = freq * (1 + bend * np.exp(-t * 30))  # a small pitch drop at the start (bend < 0)
    phase = 2 * np.pi * np.cumsum(f) / RATE
    out = np.zeros_like(t)
    for ratio, level, k in partials:
        out += level * np.sin(phase * ratio) * np.exp(-t / (decay * k))
    env = np.minimum(1.0, t / attack)
    return out * env


MARIMBA = [(1, 1.0, 1.0), (3.98, 0.32, 0.35), (9.9, 0.08, 0.15)]
BELL = [(1, 1.0, 1.0), (2.0, 0.35, 0.7), (2.76, 0.28, 0.5), (5.4, 0.12, 0.3), (8.93, 0.05, 0.2)]
WOOD = [(1, 1.0, 1.0), (2.32, 0.4, 0.5), (4.25, 0.15, 0.3)]


def place(track, sound, at):
    i = int(RATE * at)
    track[i : i + len(sound)] += sound[: len(track) - i]


def room(x, echoes=((0.031, 0.22), (0.047, 0.16), (0.071, 0.11), (0.113, 0.07))):
    """A little room: a few soft early echoes."""
    out = x.copy()
    for delay, gain in echoes:
        d = int(RATE * delay)
        out[d:] += gain * x[:-d]
    return out


def finish(x, peak=0.7):
    x = room(x)
    fade = int(RATE * 0.02)
    x[-fade:] *= np.linspace(1, 0, fade)
    return x / (np.max(np.abs(x)) or 1) * peak


def right():
    t = np.zeros(int(RATE * 0.7))
    place(t, note(1046.5, 0.6, MARIMBA, 0.16), 0.0)  # C6
    place(t, note(1568.0, 0.6, MARIMBA, 0.2), 0.085)  # G6
    return finish(t)


def wrong():
    t = np.zeros(int(RATE * 0.6))
    place(t, note(329.6, 0.5, WOOD, 0.09, bend=-0.03), 0.0)  # E4
    place(t, note(261.6, 0.5, WOOD, 0.12, bend=-0.03), 0.13)  # C4
    return finish(t, 0.55)


def tap():
    t = np.zeros(int(RATE * 0.12))
    place(t, note(1320.0, 0.1, WOOD, 0.018, attack=0.001), 0.0)
    return finish(t, 0.5)


def done():
    t = np.zeros(int(RATE * 1.8))
    for i, f in enumerate([523.3, 659.3, 784.0, 1046.5]):  # C5 E5 G5 C6
        place(t, note(f, 1.4, BELL, 0.35), i * 0.11)
    for f in [523.3, 659.3, 784.0, 1046.5, 1318.5]:  # the last chord rings
        place(t, 0.45 * note(f, 1.3, BELL, 0.55), 0.48)
    return finish(t, 0.75)


def write(name, x):
    os.makedirs(OUT, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        path = f.name
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-codec:a", "libmp3lame", "-b:a", "96k", os.path.join(OUT, f"{name}.mp3")], check=True)
    os.unlink(path)


if __name__ == "__main__":
    for name, make in [("right", right), ("wrong", wrong), ("tap", tap), ("done", done)]:
        write(name, make())
    print("wrote", sorted(os.listdir(OUT)))
