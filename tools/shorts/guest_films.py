"""Make eight N4 conversation shorts using the game's footage, speech and typefaces."""
import argparse
import io
import json
import math
import os
import subprocess as sp
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

from guest_lines import films

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "apps/web/public"
MODULES = Path(os.environ.get("WEB_MODULES", ROOT / "apps/web/node_modules"))
FF = [os.environ.get("FFMPEG", "ffmpeg"), "-hide_banner", "-loglevel", "error", "-nostdin", "-y"]
FPS, RATE = 30, 48000
W, H, CX = 1080, 1920, 504
WHITE, SUN = "#fffdf4", "#ffdd78"


def unit(z):
    return max(0, min(1, z))


def ease(z):
    x = unit(z)
    return x * x * (3 - 2 * x)


@lru_cache(None)
def face(style):
    if style == "ja":
        font = TTFont(MODULES / "@fontsource/klee-one/files/klee-one-japanese-600-normal.woff2")
    else:
        font = TTFont(MODULES / "@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2")
        font = instantiateVariableFont(font, {"wght": int(style)})
    font.flavor = None
    data = io.BytesIO()
    font.save(data)
    if style == "800":
        # The vowel ō is only present in Nunito's Latin Extended subset.
        ext = TTFont(MODULES / "@fontsource-variable/nunito/files/nunito-latin-ext-wght-normal.woff2")
        ext = instantiateVariableFont(ext, {"wght": 800})
        ext.flavor = None
        other = io.BytesIO()
        ext.save(other)
        joined = Merger().merge([data, other])
        assert ord("ō") in joined.getBestCmap()
        data = io.BytesIO()
        joined.save(data)
    return data.getvalue()


@lru_cache(None)
def font(style, size):
    return ImageFont.truetype(io.BytesIO(face(style)), size)


def fit(lines, style, size, width):
    f = font(style, size)
    widest = max(f.getlength(line) for line in lines)
    size = min(size, int(size * width / max(widest, 1)))
    if size < 45 or (style == "ja" and size < 61):
        raise ValueError((size, lines))
    return font(style, size)


def row(draw, line, y, f, color, stroke=1, highlight=None):
    x = CX - f.getlength(line) / 2
    split = line.partition(highlight) if highlight else (line, "", "")
    for j, piece in enumerate(split):
        if not piece:
            continue
        # Align all pieces to the bounding box of the full line.
        _, top, _, bottom = f.getbbox(line)
        draw.text((round(x), round(y - (top + bottom) / 2)), piece, font=f,
                  fill=SUN if j == 1 else color, stroke_width=stroke)
        x += f.getlength(piece)


def lines(draw, text, y, style, size, color=WHITE, highlight=None, width=826):
    parts = text.split("/")
    f = fit(parts, style, size, width)
    gap = round(f.size * (1.20 if style == "ja" else 1.12))
    for i, line in enumerate(parts):
        row(draw, line, y + (i - (len(parts) - 1) / 2) * gap, f, color,
            2 if style == "ja" else 0, highlight)
    return gap


@lru_cache(80)
def lettering(kind, text, sub="", highlight=None):
    canvas = Image.new("RGBA", (W, H))
    draw = ImageDraw.Draw(canvas)
    if kind == "opening":
        a, b = text.split("/")
        first = fit([a], "850", 87, 820)
        second = fit([b], "950", 111, 834)
        row(draw, a, 270, first, WHITE, 0)
        row(draw, b, 282 + (first.size + second.size) / 2, second, SUN, 0)
    elif kind == "name":
        lines(draw, text, 266, "850", 63)
    elif kind == "question":
        lines(draw, text, 1350, "900", 83)
    elif kind == "close":
        lines(draw, "Meet " + text + " in", 1284, "800", 64)
        lines(draw, "Kappily", 1398, "1000", 124, SUN)
        lines(draw, "Learn Japanese", 1510, "800", 51)
    else:
        double = "/" in text
        y = 1282 if double else 1313
        lines(draw, text, y, "ja", 98 if kind == "say" else 86, highlight=highlight)
        lines(draw, sub, 1455 if double else 1440, "800", 57 if kind == "say" else 55)
    box = canvas.getbbox()
    x, y, right, bottom = box
    if x < 65 or right > 942 or y < 164 or bottom > 1575:
        raise ValueError((box, text))
    x, y = x - 36, y - 36
    canvas = canvas.crop((x, y, right + 36, bottom + 36))
    shadow = Image.new("RGBA", canvas.size, "#0b101c")
    shadow.putalpha(canvas.getchannel("A").filter(ImageFilter.GaussianBlur(5)))
    shadow = ImageChops.offset(shadow, 0, 4)
    shadow.alpha_composite(canvas)
    return shadow, x, y


def overlay(im, label, age=1.0):
    layer, x, y = label
    p = ease(age / .15)
    opacity = layer.getchannel("A")
    if p < 1:
        opacity = opacity.point(lambda a: round(a * p))
    im.paste(layer, (x, y + round(16 * (1 - p))), opacity)


def translate(im, script, t):
    a, q, answer, act, repeat, end, length = script.times
    if t < a:
        overlay(im, lettering("opening", script.hook))
    elif t < q or act <= t < repeat:
        age = t - (a if t < q else act)
        parts = script.opening if t < q else script.reaction
        start, ja, en = next(part for part in reversed(parts) if part[0] <= age + .0001)
        if t < q and script.name not in script.hook:
            overlay(im, lettering("name", script.name), age)
        overlay(im, lettering("dialogue", ja, en), age - start)
    elif t < answer:
        overlay(im, lettering("question", script.cue), t - q)
    elif t < end:
        ja, en, roman, emphasis = script.answer
        second = t >= repeat
        age = t - (repeat if second else answer)
        accent = emphasis if second or age >= (act - answer) * .58 else None
        overlay(im, lettering("say", ja, roman if second else en, accent), age)
    else:
        overlay(im, lettering("close", script.name), t - end)


@lru_cache(8)
def background(out, town, wide, soft):
    base = Image.open(out / f"scene-{town}-{int(wide)}.jpg").convert("RGB")
    if base.size != (1296, 2304):
        raise ValueError("Generate full size scenery before rendering.")
    if soft:
        base = base.filter(ImageFilter.GaussianBlur(6.5))
    return base


@lru_cache(4)
def veil(top):
    y = np.arange(H)
    alpha = np.interp(y, [0, 270, 455, 660, 936, 1178, 1330, 1600, H],
                      [155, 161, 112, 9, 9, 125, 179, 190, 148] if top else
                      [92, 102, 40, 0, 3, 117, 177, 190, 148])
    return Image.fromarray(alpha.astype("uint8")[:, None]).resize((W, H))


@lru_cache(256)
def floor_shadow(width):
    size = (width + 140, 144)
    layer = Image.new("L", size)
    ImageDraw.Draw(layer).ellipse((70, 41, width + 70, 103), 141)
    return layer.filter(ImageFilter.GaussianBlur(20))


def shadow(im, x, y, width):
    s = floor_shadow(width)
    im.paste("#1e1222", (x - s.width // 2, y - s.height // 2, x - s.width // 2 + s.width,
                         y - s.height // 2 + s.height), s)


@lru_cache(4)
def item(which):
    return Image.open(PUBLIC / f"words/{which}.webp").convert("RGBA")


def prop(im, town, t, times):
    if town == 1:
        drop = unit(t / .32)
        x, y = 766, 1044 - round(120 * (1 - drop * drop))
        width = 287 + round(15 * ease((t - times[4]) / 2))
        key = "V0168"
    elif town == 8 and times[1] <= t < times[5]:
        x, y = 739, 1060 + round(268 * (1 - ease((t - times[1]) / .45)))
        width, key = 261, "V0120"
    else:
        return
    overlay_item = item(key).resize((width, width), Image.LANCZOS)
    shadow(im, x, y + round(width * .38), int(width * .68))
    im.paste(overlay_item, (x - width // 2, y - width // 2), overlay_item)


def shot(t, s):
    a, q, answer, act, repeat, end, length = s.times
    if t < a:
        return False, False, .94 + .06 * ease(t / a), 1160
    if t < q:
        return False, True, 1.07 + .055 * ease((t - a) / (q - a)), 1105
    if t < answer:
        return False, False, .91 + .07 * ease((t - q) / (answer - q)), 1130
    if t < act:
        return False, True, 1.03 + .035 * ease((t - answer) / (act - answer)), 1100
    if t < repeat:
        return False, True, 1.10 - .06 * ease((t - act) / (repeat - act)), 1100
    if t < end:
        return False, False, .93 + .05 * ease((t - repeat) / (end - repeat)), 1090
    return True, False, .80 - .055 * ease((t - end) / (length - end)), 1110


def compose(out, town, s, n, packed):
    t = n / FPS
    wide, soft, scale, base_y = shot(t, s)
    bg = background(out, town, wide, soft)
    pan = t * .33 + town
    left = 108 + round((88 if wide else 44) * math.sin(pan))
    top = 198 + round((83 if wide else 30) * math.cos(pan))
    im = bg.crop((left, top, left + W, top + H))
    im.paste("#101725", (0, 0, W, H), veil(t < s.times[0]))
    if wide:
        # Let the whole location carry the closing line, unobscured by an oversized actor.
        translate(im, s, t)
        if t > s.times[-1] - .30:
            # Match the opening camera on the last frame.
            im = Image.blend(im, opening_frame(out, town), ease((t - s.times[-1] + .30) / .30))
        return im
    # The upper half stores premultiplied colour, the lower half stores alpha.
    raw = Image.frombytes("RGB", (480, 780), packed)
    alpha = raw.crop((0, 390, 480, 780)).getchannel("G").point(lambda a: max(0, min(255, round((a - 5) * 1.042))))
    rgb = ImageChops.darker(raw.crop((0, 0, 480, 390)), alpha.convert("RGB"))
    fg = Image.merge("RGBa", (*rgb.split(), alpha))
    ratio = scale * (1.93 if town == 1 else 2.08)
    fg = fg.resize((round(480 * ratio), round(390 * ratio)), Image.BICUBIC).convert("RGBA")
    x = CX - (32 if town in (1, 5, 8) else 0)
    shadow(im, x, base_y - 6, round([395, 234, 327, 290, 340, 308, 401, 288][town - 1] * scale))
    im.paste(fg, (x - fg.width // 2, base_y - round(352 * ratio)), fg)
    prop(im, town, t, s.times)
    translate(im, s, t)
    return im


def mix(out, town, s, name):
    a, q, answer, act, repeat, end, length = s.times
    source = json.loads((out / "speech.json").read_text())
    master = np.zeros(RATE * length)
    score = np.zeros_like(master)
    rng = np.random.default_rng(13 + town)

    def put(target, when, sample):
        pos = round(when * RATE)
        n = min(len(sample), len(target) - pos)
        target[pos:pos + n] += sample[:n]

    def read(path):
        raw = sp.check_output(FF + ["-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"])
        return np.frombuffer(raw, dtype="<f4").astype(float)

    expected = ["".join(x[1] for x in s.opening), s.answer[0], "".join(x[1] for x in s.reaction)]
    for part, trim in enumerate(s.cuts):
        key = f"{town}-{part}"
        row = next(r for r in source if r["id"] == key)
        text = expected[part].replace("/", "")
        if not row["text"].endswith(text) or bool(trim) != (row["text"] != text):
            raise ValueError(f"Check recording {key}")
        voice = read(out / f"{key}.mp3")[round(RATE * trim):]
        when, until = [(a, q), (answer, act), (act, repeat)][part]
        active = voice[np.abs(voice) > .007]
        if len(active) == 0 or np.abs(voice[:round(.07 * RATE)]).max() > .015:
            raise ValueError(f"Check in point {key}")
        last = np.flatnonzero(np.abs(voice) > .006)[-1] / RATE
        if when + last > until - .13:
            raise ValueError(f"Check out point {key}")
        put(master, when, voice * .133 / np.sqrt(np.mean(active ** 2)))

    # A sparse pentatonic melody. The space before the reply belongs to the viewer.
    roots = [196.00, 220.00, 174.61, 196.00, 220.00, 164.81, 174.61, 196.00]
    root = roots[town - 1]
    degrees = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]
    if town in (3, 4, 7, 8):
        degrees = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22]

    def pluck(when, step, gain, hold=.35):
        t = np.arange(round(2.4 * RATE)) / RATE
        phase = math.tau * (root * 2 ** (degrees[step] / 12)) * t
        attack = 1 - np.exp(-t * 270)
        timbre = np.sin(phase) + .35 * np.sin(phase * 2.001) * np.exp(-6 * t)
        timbre += .18 * np.sin(phase * 3.008) * np.exp(-13 * t)
        put(score, when, gain * attack * np.exp(-t / hold) * timbre)

    for i, step in enumerate([0, 3, 5, 4 + town % 3]):
        pluck(.03 + i * .17, step, .052 - .005 * i, .52)
    for i in range(1, int(length * 1.25)):
        when = i * .8
        if q - .2 < when < answer + .20 or when >= end - .1:
            continue
        pluck(when, (0, 3, 2, 4, 0, 3, 1, 3)[(i + town) % 8], .014, .45)
    for i, step in enumerate((6, 5, 3)):
        pluck(q + .12 + i * .80, step, .031, .19)
    for i, step in enumerate((3, 5, 7)):
        pluck(answer + .049 * i, step, .023, .25)
    for i, step in enumerate((7, 5, 3, 4, 5)):
        pluck(end + .18 * i, step, .042, .42)
    if town == 1:
        put(score, .30, read(PUBLIC / "sounds/tap.mp3") * .29)
    if town == 6:
        # One low drum accent on the downbeat after the answer.
        t = np.arange(RATE) / RATE
        skin = np.sin(math.tau * (102 * t + 1.1 * (1 - np.exp(-47 * t))))
        skin += .3 * np.sin(math.tau * 171 * t) + .24 * rng.normal(size=len(t)) * np.exp(-110 * t)
        put(score, act - .31, .178 * skin * (1 - np.exp(-480 * t)) * np.exp(-6 * t))
    master += score
    for dt, amount in [(.085, .10), (.163, .07)]:
        put(master, dt, score * amount)
    master[-RATE // 2:] *= np.linspace(1, 0, RATE // 2)
    master *= min(1, .95 / np.abs(master).max())
    with wave.open(str(name.with_suffix(".wav")), "wb") as f:
        f.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        f.writeframes((master * 32767).astype("<i2").tobytes())


def frames(out, town, s, picks=None):
    size = 480 * 780 * 3
    ends = [round(ts * FPS) for ts, _ in s.actions[1:]] + [s.times[-1] * FPS]
    for (ts, action), stop in zip(s.actions, ends):
        n = round(ts * FPS)
        if picks and not any(n <= i < stop for i in picks):
            continue
        src = PUBLIC / f"animations/mascot/{s.guest}_{action}.480.mp4"
        # A one-off reaction returns to the neutral idle loop.
        duration = {"sad": 120, "joy": 60, "wave": 60}.get(action)
        while n < stop:
            count = min(duration or stop - n, stop - n)
            args = FF + ["-threads", "1", "-stream_loop", "-1", "-i", str(src), "-frames:v", str(count),
                         "-threads", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
            with sp.Popen(args, stdout=sp.PIPE) as proc:
                for _ in range(count):
                    raw = proc.stdout.read(size)
                    if len(raw) != size:
                        raise RuntimeError(src)
                    if not picks or n in picks:
                        yield compose(out, town, s, n, raw)
                    n += 1
            if proc.returncode:
                raise RuntimeError(src)
            src = PUBLIC / f"animations/mascot/{s.guest}_idle.480.mp4"
            duration = None


@lru_cache(1)
def opening_frame(out, town):
    s = films[town - 1]
    src = PUBLIC / f"animations/mascot/{s.guest}_{s.actions[0][1]}.480.mp4"
    raw = sp.check_output(FF + ["-threads", "1", "-i", str(src), "-frames:v", "1",
                                "-threads", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
    return compose(out, town, s, 0, raw)


def render(out, town, proof):
    s = films[town - 1]
    name = out / f"{town:02d}-{s.name.lower()}"
    a, q, answer, act, repeat, end, length = s.times
    if proof:
        picks = sorted({round(t * FPS) for t in
                        [.80, *(a + start + .65 for start, *_ in s.opening), q + 1, act - .46,
                         *(act + start + .75 for start, *_ in s.reaction), repeat + .8, end + .9]})
        strip = Image.new("RGB", (len(picks) * 243, 432))
        for i, frame in enumerate(frames(out, town, s, picks)):
            strip.paste(frame.resize((243, 432), Image.LANCZOS), (i * 243, 0))
        strip.save(out / f"proof-{town}.jpg", quality=94)
        return
    mix(out, town, s, name)
    args = FF + ["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1080x1920", "-r", "30", "-i", "-",
                 "-i", str(name.with_suffix(".wav")), "-af", "loudnorm=I=-16:TP=-2:LRA=7", "-ar", str(RATE),
                 "-c:v", "libx264", "-preset", "veryfast", "-threads", "4", "-crf", "16",
                 "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart",
                 str(name.with_suffix(".mp4"))]
    with sp.Popen(args, stdin=sp.PIPE) as enc:
        for frame in frames(out, town, s):
            enc.stdin.write(frame.tobytes())
    if enc.returncode:
        raise RuntimeError(name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("out", type=Path)
    parser.add_argument("towns", type=int, choices=range(1, 9), nargs="+")
    parser.add_argument("--proof", action="store_true")
    args = parser.parse_args()
    out = args.out.resolve()
    if out.is_relative_to(ROOT):
        parser.error("Use an external output folder")
    for town in args.towns:
        render(out, town, args.proof)
        print("Done", town, flush=True)
