"""Prompt files: prompts/{job}/v{N}.md with a small front-matter header.

    ---
    effort: medium
    max_tokens: 8000
    schema: practice_summary
    ---
    System prompt text...

A changed prompt is a new file (v2.md); the version used is stored with each result.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from pathlib import Path

from .config import REPO_ROOT

_FRONT = re.compile(r"\A---\n(.*?)\n---\n(.*)\Z", re.S)


@dataclass(frozen=True)
class Prompt:
    job: str
    version: str
    system: str
    effort: str
    max_tokens: int
    schema: str | None


def _versions(folder: Path) -> list[int]:
    return sorted(int(p.stem[1:]) for p in folder.glob("v*.md") if p.stem[1:].isdigit())


def load_prompt(job: str, version: int | None = None, prompts_dir: Path = REPO_ROOT / "prompts") -> Prompt:
    folder = prompts_dir / job
    if version is None:
        override = os.environ.get("PROMPT_VERSION_" + re.sub(r"\W", "_", job).upper())
        versions = _versions(folder)
        if not versions:
            raise FileNotFoundError(f"no prompt files in {folder}")
        version = int(override) if override else versions[-1]
    text = (folder / f"v{version}.md").read_text()
    m = _FRONT.match(text)
    if not m:
        raise ValueError(f"{folder}/v{version}.md has no front matter")
    meta: dict[str, str] = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            key, value = line.split(":", 1)
            meta[key.strip()] = value.strip()
    return Prompt(
        job=job,
        version=f"{job}/v{version}",
        system=m.group(2).strip(),
        effort=meta.get("effort", "medium"),
        max_tokens=int(meta.get("max_tokens", "8000")),
        schema=meta.get("schema") or None,
    )
