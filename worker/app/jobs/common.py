"""Helpers shared by job handlers."""

from __future__ import annotations

from ..runtime import PermanentError


def require(row, what: str):
    if row is None:
        raise PermanentError(f"{what} not found")
    return row
