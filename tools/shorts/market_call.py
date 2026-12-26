from pathlib import Path
from functools import lru_cache
import math
import os
import subprocess as sp
import sys

from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

public = Path(__file__).resolve().parents[2] / "apps/web/public"
out = Path(sys.argv[1]).resolve()
voice = Path(sys.argv[2])
ff = [os.getenv("FFMPEG", "ffmpeg"), "-loglevel", "error", "-y"]
W, H = 1080, 1920
cream, ink, mint, gold = "#fff9e7", "#102f30", "#76f1be", "#ffcf5c"
font_path = os.getenv("SHORT_FONT", "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc")


@lru_cache(None)
def font(size):
    return ImageFont.truetype(font_path, size, index=0)


def label(x, y, txt, size, color, width=850):
    while font(size).getlength(txt) > width:
        size -= 1
    d.text((x, y), txt, fill=color, anchor="mm", font=font(size))


def pill(x, y, w, h, color):
    d.rounded_rectangle((x-w//2, y-h//2, x+w//2, y+h//2), radius=h//2, fill=color)


def rgb(data, size):
    if len(data) != size[0]*size[1]*3:
        raise ValueError("Incomplete frame")
    return Image.frombytes("RGB", size, data)


def clip(name, frames):
    return sp.Popen(ff + ["-stream_loop", "-1", "-i", str(public / f"animations/mascot/tanuki_{name}.960.mp4"),
                          "-frames:v", str(frames), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=sp.PIPE)


def speaker(proc):
    frame = rgb(proc.stdout.read(960*1560*3), (960, 1560))
    alpha = frame.crop((0, 780, 960, 1560)).getchannel("G").point(lambda a: 0 if a < 5 else a)
    fg = ImageChops.darker(frame.crop((0, 0, 960, 780)), alpha.convert("RGB"))
    return Image.merge("RGBa", (*fg.split(), alpha)).convert("RGBA")


def mix():
    tracks = [(voice / f"{i}.mp3", t, db) for i, t, db in [(0, 2.08, 5), (1, 8.08, -1), (2, 12.05, 2)]]
    tracks += [(public / f"sounds/{name}.mp3", t, db) for name, t, db in [
        ("ring", 0, -10), ("connect", 1.65, -12), ("tap", 5, -9), ("tap", 6, -9),
        ("tap", 7, -9), ("right", 7.91, -11), ("sparkle", 14.95, -8)]]
    args, filters = [], []
    for i, (path, t, db) in enumerate(tracks):
        args.extend(["-i", str(path)])
        filters.append(f"[{i}:a]aresample=48000,volume={db}dB,adelay={round(t*1000)}:all=1[s{i}]")
    filters.append("".join(f"[s{i}]" for i in range(len(tracks))) +
                   f"amix=inputs={len(tracks)}:normalize=0,apad,atrim=duration=18,loudnorm=I=-16:TP=-2:LRA=8")
    return sp.check_output(ff + args + ["-filter_complex", ";".join(filters), "-ar", "48000", "-f", "wav", "-"])


if out.suffix != ".mp4" or out.is_relative_to(public.parents[2]):
    raise ValueError("Choose an MP4 outside the repository")
out.parent.mkdir(parents=True, exist_ok=True)
sound = out.with_suffix(".wav")
sound.write_bytes(mix())
movie = public / "movies/town-2-portrait.mp4"
raw = sp.check_output(ff + ["-ss", "5.25", "-i", str(movie), "-frames:v", "1", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"])
bg = rgb(raw, (W, H)).filter(ImageFilter.GaussianBlur(5))
shade = Image.new("L", (1, H))
shade.putdata([int(45+155*max(0, 1-y/710)+140*max(0, (y-850)/1070)) for y in range(H)])
bg = Image.composite(Image.new("RGB", bg.size, "#07292b"), bg, shade.resize(bg.size))
apple = Image.open(public / "words/V0712.webp").convert("RGBA")
enc = sp.Popen(ff + ["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1080x1920", "-r", "30", "-i", "-",
                     "-i", str(sound), "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-threads", "6",
                     "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)], stdin=sp.PIPE)
actor = None
for n in range(540):
    t = n/30
    im = bg.copy()
    d = ImageDraw.Draw(im)
    if n in [0, 60, 360, 405, 450]:
        if actor:
            actor.stdout.close()
            actor.wait()
        actor = clip({0: "wave", 360: "nod", 450: "joy"}.get(n, "idle"), {0: 60, 60: 300, 360: 45, 405: 45, 450: 90}[n])
    fg = speaker(actor)
    im.paste(fg, (50, 230), fg)
    pill(510, 165, 640, 90, ink)
    label(510, 158, "02    /    TANUKI’S MARKET", 39, mint)
    d.rounded_rectangle((62, 950, 958, 1570), 67, fill=ink)
    d.rounded_rectangle((62, 937, 958, 1557), 67, fill=cream)
    if 8 <= t < 12:
        pill(510, 927, 630, 222, gold)
    for i in range(3):
        a = min(1, max(0, (t-i*.24+.12)/.30))
        if t >= 17.55 and i:
            a *= max(0, (17.95-t)/.4)
        side = round(182*a*(1+.1*math.sin(a*math.pi)))
        if side > 1:
            icon = apple.resize((side, side), getattr(Image, "Resampling", Image).LANCZOS)
            im.paste(icon, (510+198*(i-1)-side//2, 919-side//2), icon)
    if t < 2:
        label(510, 1140, "Order 3 apples", 100, ink, 785)
        label(510, 1283, "in Japanese.", 100, "#b93e21")
        pill(510, 1440, 400, 84, ink)
        label(510, 1433, "Incoming call", 42, mint)
    elif t < 5:
        label(510, 1100, "TANUKI", 44, "#087158")
        label(510, 1245, "はい。いくつですか。", 94, ink, 795)
        label(510, 1410, "Sure. How many?", 74, ink, 785)
    elif t < 8:
        label(510, 1140, "Your turn!", 106, ink)
        label(510, 1280, "3 apples", 80, "#b93e21")
        pill(510, 1445, 680, 26, "#dfddc9")
        length = max(26, round(680*(8-t)/3))
        pill(170+length//2, 1445, length, 26, "#087158")
    elif t < 12:
        label(510, 1092, "YOU", 44, "#087158")
        d.rounded_rectangle((106, 1162, 285, 1302), 25, fill=gold)
        label(510, 1222, "三つおねがいします。", 93, ink, 800)
        if t < 10.3:
            label(510, 1398, "Mittsu onegaishimasu.", 67, "#087158", 790)
        else:
            label(510, 1398, "Three, please.", 81, "#087158")
    elif t < 15:
        label(510, 1092, "TANUKI", 44, "#087158")
        label(510, 1215, "三つ、三百円です。", 95, ink, 795)
        label(510, 1362, "Three for 300 yen.", 68, ink)
        if t >= 12.8:
            pill(510, 1480, 266, 90, gold)
            label(510, 1470, "¥300", 63, ink)
    else:
        label(510, 1155, "Try the next call in", 65, ink, 788)
        label(510, 1305, "Kappily", 130, ink, 680)
        label(510, 1460, "Learn Japanese", 55, "#087158", 680)
    enc.stdin.write(im.tobytes())
enc.stdin.close()
actor.stdout.close()
actor.wait()
if enc.wait():
    raise SystemExit("Encode failed")
