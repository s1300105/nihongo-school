"""Email through Resend. Without an API key, messages are only recorded (development)."""

from __future__ import annotations

from typing import Protocol

import httpx


class Mailer(Protocol):
    def send(self, to: str, subject: str, html: str) -> None: ...


class ResendMailer:
    def __init__(self, api_key: str, sender: str):
        self.api_key = api_key
        self.sender = sender

    def send(self, to: str, subject: str, html: str) -> None:
        r = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {self.api_key}"},
            json={"from": self.sender, "to": [to], "subject": subject, "html": html},
            timeout=30,
        )
        r.raise_for_status()


class FakeMailer:
    def __init__(self) -> None:
        self.sent: list[dict] = []

    def send(self, to: str, subject: str, html: str) -> None:
        self.sent.append({"to": to, "subject": subject, "html": html})


def make_mailer(api_key: str, sender: str) -> Mailer:
    return ResendMailer(api_key, sender) if api_key and sender else FakeMailer()
