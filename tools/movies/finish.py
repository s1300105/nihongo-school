"""Join the four shots and the 301-frame travel score."""

import argparse
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import wave

FF = os.environ.get("FFMPEG", "ffmpeg")
OUT = Path(__file__).resolve().parents[2] / "apps/web/public/movies"


def ffmpeg(*args):
    subprocess.run([FF, "-nostdin", "-v", "error", "-y", *args], check=True)


def check_movie(path):
    """Catch blank WebGL readbacks, missing frames and malformed delivery files."""
    data = path.read_bytes()
    if len(data) > 20_000_000 or not 0 < data.find(b"moov") < data.find(b"mdat"):
        raise ValueError(f"Check size or faststart: {path}")
    w, h = (54, 96) if "portrait" in path.name else (96, 54)
    frames = subprocess.check_output(
        [
            FF,
            "-v",
            "error",
            "-xerror",
            "-i",
            path,
            "-an",
            "-vf",
            f"scale={w}:{h}",
            "-fps_mode",
            "passthrough",
            "-pix_fmt",
            "gray",
            "-f",
            "rawvideo",
            "pipe:1",
        ]
    )
    stride = w * h
    if len(frames) != 301 * stride:
        raise ValueError(f"Expected 301 frames: {path}")
    for f in range(301):
        pixels = frames[f * stride : (f + 1) * stride]
        if f in (0, 300) and min(pixels) < 245:
            raise ValueError(f"Expected white at {path}:{f}")
        if 0 < f < 300 and max(pixels) - min(pixels) < 3:
            raise ValueError(f"Blank frame at {path}:{f}")


def finish(folder, town):
    music = folder / f"{town}.wav"
    with wave.open(str(music)) as audio:
        if (audio.getframerate(), audio.getnchannels(), audio.getnframes()) != (48000, 2, 481600):
            raise ValueError(f"Expected a stereo 301-frame score: {music}")
    for suffix in ("", "-portrait"):
        name = f"town-{town}{suffix}"
        frames = folder / name
        if not all((frames / f"{i:03d}.jpg").is_file() for i in range(301)):
            raise ValueError(f"Missing frames in {frames}")
        with TemporaryDirectory(dir=OUT) as temp:
            mp4 = Path(temp) / (name + ".mp4")
            poster = Path(temp) / (name + ".jpg")
            # White at both endpoints, as in the original trip to the market.
            # A short wash of light at the cut, without a blank frame.
            cloud = (
                "eq=brightness='0.42*max(0,1-abs(n-90)/9)':eval=frame,"
                if town == 1 else ""
            )
            graph = (
                "[0:v]trim=end_frame=301,"
                "scale=in_range=full:out_range=limited:in_color_matrix=bt601:out_color_matrix=bt709,"
                f"format=yuv420p,{cloud}fade=t=in:s=0:n=12:c=white,fade=t=out:s=282:n=18:c=white,format=yuv420p[v]"
            )
            ffmpeg(
                "-framerate",
                "30",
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
                "-pix_fmt",
                "yuv420p",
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
                "-force_key_frames",
                "3,5.5,8",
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
            check_movie(mp4)
            size, still = mp4.stat().st_size, poster.stat().st_size
            mp4.replace(OUT / mp4.name)
            poster.replace(OUT / poster.name)
        print(name, size, still, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--n4", action="store_true")
    parser.add_argument("town", nargs="+", type=int, choices=range(1, 9))
    args = parser.parse_args()
    if args.n4:
        OUT = OUT / "n4"
        OUT.mkdir(exist_ok=True)
    elif min(args.town) < 3:
        parser.error("Towns 1 and 2 require --n4")
    for number in args.town:
        finish(args.folder, number)
