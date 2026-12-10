"""Helpers shared by job handlers."""

from __future__ import annotations

import json

from ..db import Jsonb
from ..runtime import PermanentError

LEVEL_LABEL = {
    "n5": "intro (absolute beginner, JLPT N5 and below)",
    "n4": "beginner (about JLPT N4)",
    "n3": "intermediate (about JLPT N3)",
    "n2": "upper intermediate (about JLPT N2)",
    "n1": "advanced (about JLPT N1)",
}


def require(row, what: str):
    if row is None:
        raise PermanentError(f"{what} not found")
    return row


def body_sentences(material_type: str, body: dict) -> list[str]:
    if material_type == "dialogue":
        return [line["ja"] for line in body.get("lines", [])]
    return list(body.get("paragraphs", []))


def expressions_block(expressions: list[dict]) -> str:
    return "\n".join(f"{e['position']}. {e['expression']} ({e['reading']}): {e['meaning_en']}" for e in expressions)


def dumps(value) -> str:
    return json.dumps(value, ensure_ascii=False, indent=1, default=str)


def notify(conn, user_id, kind: str, payload: dict, email: bool = True) -> None:
    """An in-app notification, and an email one unless `email` is off."""
    conn.execute(
        "insert into public.notifications (user_id, kind, channel, payload) values (%s, %s, 'in_app', %s)",
        (user_id, kind, Jsonb(payload)),
    )
    if email:
        conn.execute(
            "insert into public.notifications (user_id, kind, channel, payload) values (%s, %s, 'email', %s)",
            (user_id, kind, Jsonb(payload)),
        )
