"""JSON Schemas shared by the worker and the web app (repository folder schemas/)."""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path

import jsonschema

from .config import REPO_ROOT


@cache
def load_schema(name: str, schemas_dir: Path = REPO_ROOT / "schemas") -> dict:
    return json.loads((schemas_dir / f"{name}.schema.json").read_text())


def api_schema(name: str) -> dict:
    """The schema as sent to the API (without the $schema and title keys)."""
    return {k: v for k, v in load_schema(name).items() if k not in ("$schema", "title")}


def validate(name: str, data: object) -> None:
    jsonschema.validate(data, load_schema(name))
