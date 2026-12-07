"""Text to speech (Azure AI Speech) and speech to text (provider chosen in M3; 'fake' until then)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol
from xml.sax.saxutils import escape

import httpx

VOICE_A = "ja-JP-NanamiNeural"
VOICE_B = "ja-JP-KeitaNeural"


@dataclass
class Utterance:
    text: str
    voice: str = VOICE_A


class TTS(Protocol):
    def synthesize(self, utterances: list[Utterance], pause_ms: int = 400) -> bytes: ...


def build_ssml(utterances: list[Utterance], pause_ms: int = 400) -> str:
    parts = []
    for i, u in enumerate(utterances):
        brk = f'<break time="{pause_ms}ms"/>' if i < len(utterances) - 1 else ""
        parts.append(f'<voice name="{u.voice}">{escape(u.text)}{brk}</voice>')
    return (
        '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ja-JP">'
        + "".join(parts)
        + "</speak>"
    )


class AzureTTS:
    def __init__(self, key: str, region: str):
        self.key = key
        self.url = f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1"

    def synthesize(self, utterances: list[Utterance], pause_ms: int = 400) -> bytes:
        r = httpx.post(
            self.url,
            content=build_ssml(utterances, pause_ms).encode(),
            headers={
                "Ocp-Apim-Subscription-Key": self.key,
                "Content-Type": "application/ssml+xml",
                "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
                "User-Agent": "nihongo-worker",
            },
            timeout=120,
        )
        r.raise_for_status()
        return r.content


class FakeTTS:
    """Returns the SSML bytes instead of audio, so tests can check what would be spoken."""

    def __init__(self) -> None:
        self.calls: list[str] = []

    def synthesize(self, utterances: list[Utterance], pause_ms: int = 400) -> bytes:
        ssml = build_ssml(utterances, pause_ms)
        self.calls.append(ssml)
        return ssml.encode()


@dataclass
class Transcript:
    text: str
    segments: list[dict]
    provider: str


class ASR(Protocol):
    def transcribe(self, audio: bytes, mime: str) -> Transcript: ...


class FakeASR:
    """Development stand-in. Reads UTF-8 text if the 'audio' is text, else returns an empty transcript."""

    def transcribe(self, audio: bytes, mime: str) -> Transcript:
        try:
            text = audio.decode("utf-8")
        except UnicodeDecodeError:
            text = ""
        segments = [
            {"start_ms": i * 5000, "end_ms": i * 5000 + 4000, "text": line}
            for i, line in enumerate(t for t in text.splitlines() if t.strip())
        ]
        return Transcript(text=text, segments=segments, provider="fake")


def make_tts(key: str, region: str) -> TTS:
    return AzureTTS(key, region) if key and region else FakeTTS()


def make_asr(provider: str) -> ASR:
    if provider == "fake":
        return FakeASR()
    raise ValueError(f"unknown ASR provider {provider!r}; add an adapter in app/speech.py")
