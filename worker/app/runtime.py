"""Job context, handler registry and the queue loop."""

from __future__ import annotations

import logging
import time
import traceback
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from .ai import AI, PermanentAIError
from .config import Settings
from .db import ConnFactory, transaction
from .mail import Mailer
from .speech import ASR, TTS
from .storage import Storage

log = logging.getLogger("worker")


class PermanentError(Exception):
    """The job cannot succeed by retrying (bad payload, missing row)."""


@dataclass
class Context:
    settings: Settings
    db: ConnFactory
    ai: AI
    storage: Storage
    tts: TTS
    asr: ASR
    mailer: Mailer
    extra: dict[str, Any] = field(default_factory=dict)


Handler = Callable[[Context, dict], None]
HANDLERS: dict[str, Handler] = {}


def job(name: str) -> Callable[[Handler], Handler]:
    def register(fn: Handler) -> Handler:
        HANDLERS[name] = fn
        return fn

    return register


def enqueue(conn, job_type: str, payload: dict, dedupe_key: str | None = None) -> str:
    from .db import Jsonb

    row = conn.execute("select public.enqueue(%s, %s, %s) as id", (job_type, Jsonb(payload), dedupe_key)).fetchone()
    return str(row["id"])


def run_once(ctx: Context, types: list[str] | None = None, lock_seconds: int = 900) -> bool:
    """Claims and runs one job. Returns False when nothing was ready."""
    with transaction(ctx.db) as conn:
        row = conn.execute("select * from public.claim_job(%s, 1, %s)", (types, lock_seconds)).fetchone()
    if row is None:
        return False
    job_id, job_type = row["id"], row["type"]
    handler = HANDLERS.get(job_type)
    try:
        if handler is None:
            raise PermanentError(f"no handler for job type {job_type}")
        log.info("job %s %s start (attempt %s)", job_type, job_id, row["attempts"])
        handler(ctx, row["payload"] or {})
    except (PermanentError, PermanentAIError) as exc:
        log.error("job %s %s failed permanently: %s", job_type, job_id, exc)
        with transaction(ctx.db) as conn:
            conn.execute("select public.fail_job(%s, %s, false)", (job_id, str(exc)))
    except Exception as exc:  # noqa: BLE001
        log.warning("job %s %s failed: %s", job_type, job_id, exc)
        detail = f"{exc}\n{traceback.format_exc(limit=5)}"
        with transaction(ctx.db) as conn:
            conn.execute("select public.fail_job(%s, %s, true)", (job_id, detail))
    else:
        with transaction(ctx.db) as conn:
            conn.execute("select public.complete_job(%s)", (job_id,))
        log.info("job %s %s done", job_type, job_id)
    return True


def run_forever(ctx: Context, types: list[str] | None = None, idle_seconds: float = 3.0) -> None:
    while True:
        try:
            worked = run_once(ctx, types)
        except Exception:  # noqa: BLE001 - keep the loop alive if the database blips
            log.exception("queue loop error")
            worked = False
        if not worked:
            time.sleep(idle_seconds)
