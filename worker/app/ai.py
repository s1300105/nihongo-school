"""Claude API wrapper: structured JSON output, cost logging to ai_calls, daily budgets.

The model comes from ANTHROPIC_MODEL; it is never written in code.
"""

from __future__ import annotations

import json
import time
from dataclasses import dataclass
from typing import Any, Protocol

from .config import Settings
from .db import ConnFactory, transaction
from .prompts import Prompt
from .schemas import api_schema, validate

FALLBACK_BETA = "server-side-fallback-2026-07-01"


class AIError(Exception):
    """Retryable failure (truncated output, invalid JSON)."""


class PermanentAIError(AIError):
    """Not worth retrying: refusal, budget exceeded, missing configuration."""


@dataclass
class AIResult:
    data: Any
    text: str
    model: str
    cost_usd: float
    input_tokens: int
    output_tokens: int


class MessageClient(Protocol):
    def create_message(self, **params: Any) -> Any: ...


class AnthropicClient:
    """Thin adapter over the official SDK so tests can swap in a fake."""

    def __init__(self, settings: Settings):
        import anthropic

        self._client = anthropic.Anthropic()
        self._fallbacks = settings.anthropic_fallbacks

    def create_message(self, **params: Any) -> Any:
        if self._fallbacks == "default":
            with self._client.beta.messages.stream(**params, betas=[FALLBACK_BETA], fallbacks="default") as stream:
                return stream.get_final_message()
        with self._client.messages.stream(**params) as stream:
            return stream.get_final_message()


class AI:
    def __init__(self, settings: Settings, db: ConnFactory | None, client: MessageClient | None = None):
        self.settings = settings
        self.db = db
        self._client = client

    @property
    def client(self) -> MessageClient:
        if self._client is None:
            self._client = AnthropicClient(self.settings)
        return self._client

    # -- budgets -------------------------------------------------------------
    def check_budget(self, student_id: str | None) -> None:
        if self.db is None:
            return
        with transaction(self.db) as conn:
            row = conn.execute(
                """select coalesce(sum(cost_usd), 0)::float as total,
                          coalesce(sum(cost_usd) filter (where student_id = %s), 0)::float as student
                   from public.ai_calls where created_at >= date_trunc('day', now())""",
                (student_id,),
            ).fetchone()
        if row["total"] >= self.settings.budget_total_usd:
            raise PermanentAIError("daily AI budget for the whole service is used up")
        if student_id and row["student"] >= self.settings.budget_per_student_usd:
            raise PermanentAIError("daily AI budget for this student is used up")

    def _log(
        self,
        *,
        job_type: str,
        prompt: Prompt,
        model: str,
        usage: Any,
        cost: float,
        latency_ms: int,
        student_id: str | None,
        related_id: str | None,
    ) -> None:
        if self.db is None:
            return
        with transaction(self.db) as conn:
            conn.execute(
                """insert into public.ai_calls (job_type, prompt_version, model, student_id, input_tokens,
                     output_tokens, cache_read_tokens, cache_write_tokens, cost_usd, latency_ms, related_id)
                   values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (
                    job_type,
                    prompt.version,
                    model,
                    student_id,
                    usage["input"],
                    usage["output"],
                    usage["cache_read"],
                    usage["cache_write"],
                    cost,
                    latency_ms,
                    related_id,
                ),
            )

    # -- calls ---------------------------------------------------------------
    def run(
        self,
        *,
        job_type: str,
        prompt: Prompt,
        user: str,
        student_id: str | None = None,
        related_id: str | None = None,
        schema: str | None = None,
    ) -> AIResult:
        """Sends one request. With a schema, the reply is parsed and validated as JSON."""
        if not self.settings.anthropic_model:
            raise PermanentAIError("ANTHROPIC_MODEL is not set")
        self.check_budget(student_id)
        schema = schema or prompt.schema
        output_config: dict[str, Any] = {"effort": prompt.effort}
        if schema:
            output_config["format"] = {"type": "json_schema", "schema": api_schema(schema)}
        params = {
            "model": self.settings.anthropic_model,
            "max_tokens": prompt.max_tokens,
            # The system prompt is identical across calls of a job, so it is cached.
            "system": [{"type": "text", "text": prompt.system, "cache_control": {"type": "ephemeral"}}],
            "messages": [{"role": "user", "content": user}],
            "output_config": output_config,
        }
        started = time.monotonic()
        message = self.client.create_message(**params)
        latency_ms = int((time.monotonic() - started) * 1000)

        u = message.usage
        usage = {
            "input": u.input_tokens or 0,
            "output": u.output_tokens or 0,
            "cache_read": getattr(u, "cache_read_input_tokens", 0) or 0,
            "cache_write": getattr(u, "cache_creation_input_tokens", 0) or 0,
        }
        cost = self.settings.prices.cost(usage["input"], usage["output"], usage["cache_read"], usage["cache_write"])
        model = getattr(message, "model", None) or self.settings.anthropic_model
        self._log(
            job_type=job_type,
            prompt=prompt,
            model=model,
            usage=usage,
            cost=cost,
            latency_ms=latency_ms,
            student_id=student_id,
            related_id=related_id,
        )

        if message.stop_reason == "refusal":
            raise PermanentAIError("the model declined this request")
        if message.stop_reason == "max_tokens":
            raise AIError("the reply was cut off at max_tokens")
        text = "".join(b.text for b in message.content if getattr(b, "type", None) == "text")
        data: Any = None
        if schema:
            try:
                data = json.loads(text)
                validate(schema, data)
            except (json.JSONDecodeError, Exception) as exc:  # noqa: BLE001
                raise AIError(f"reply did not match {schema}: {exc}") from exc
        return AIResult(
            data=data, text=text, model=model, cost_usd=cost, input_tokens=usage["input"], output_tokens=usage["output"]
        )
