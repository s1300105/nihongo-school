"""Recording clean-up with ffmpeg: drop long silences, convert to mono Opus for storage and transcription."""

from __future__ import annotations

import json
import subprocess
import tempfile
from pathlib import Path

SILENCE_FILTER = (
    "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=1.0:stop_threshold=-45dB"
)


def clean(audio: bytes, suffix: str = ".webm") -> tuple[bytes, int]:
    """Returns (opus bytes, duration in ms of what remains, i.e. roughly the speaking time)."""
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / f"in{suffix}"
        dst = Path(tmp) / "out.opus"
        src.write_bytes(audio)
        subprocess.run(
            [
                "ffmpeg",
                "-nostdin",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(src),
                "-af",
                SILENCE_FILTER,
                "-ac",
                "1",
                "-ar",
                "16000",
                "-c:a",
                "libopus",
                "-b:a",
                "20k",
                str(dst),
            ],
            check=True,
            timeout=1800,
        )
        return dst.read_bytes(), duration_ms(dst)


def duration_ms(path: Path) -> int:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
        check=True,
        capture_output=True,
        text=True,
        timeout=60,
    ).stdout
    return int(float(json.loads(out)["format"].get("duration") or 0) * 1000)
