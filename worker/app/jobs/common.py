"""Helpers shared by job handlers."""

from __future__ import annotations

import json

from ..runtime import PermanentError

LEVEL_LABEL = {
    "intro": "intro (absolute beginner, JLPT N5 and below)",
    "beginner": "beginner (about JLPT N4)",
    "intermediate": "intermediate (about JLPT N3)",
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
