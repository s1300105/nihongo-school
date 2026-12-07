"""Settings read from environment variables (see .env.example at the repository root)."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]


def _float(name: str, default: float) -> float:
    value = os.environ.get(name)
    return float(value) if value else default


@dataclass(frozen=True)
class Prices:
    """US dollars per million tokens, for the cost column of ai_calls."""

    input: float = 4.0
    output: float = 20.0
    cache_read: float = 0.2
    cache_write: float = 5.0

    def cost(self, input_tokens: int, output_tokens: int, cache_read: int, cache_write: int) -> float:
        return (
            input_tokens * self.input
            + output_tokens * self.output
            + cache_read * self.cache_read
            + cache_write * self.cache_write
        ) / 1_000_000


@dataclass(frozen=True)
class Settings:
    database_url: str = ""
    anthropic_model: str = ""
    anthropic_fallbacks: str = ""
    prices: Prices = field(default_factory=Prices)
    budget_per_student_usd: float = 1.0
    budget_total_usd: float = 30.0
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    azure_speech_key: str = ""
    azure_speech_region: str = ""
    asr_provider: str = "fake"
    resend_api_key: str = ""
    email_from: str = ""
    app_url: str = "http://localhost:3000"
    storage_dir: str = ""
    prompts_dir: Path = REPO_ROOT / "prompts"
    schemas_dir: Path = REPO_ROOT / "schemas"

    @classmethod
    def from_env(cls) -> Settings:
        e = os.environ.get
        return cls(
            database_url=e("DATABASE_URL", ""),
            anthropic_model=e("ANTHROPIC_MODEL", ""),
            anthropic_fallbacks=e("ANTHROPIC_FALLBACKS", ""),
            prices=Prices(
                input=_float("AI_PRICE_INPUT_PER_MTOK", 4.0),
                output=_float("AI_PRICE_OUTPUT_PER_MTOK", 20.0),
                cache_read=_float("AI_PRICE_CACHE_READ_PER_MTOK", 0.2),
                cache_write=_float("AI_PRICE_CACHE_WRITE_PER_MTOK", 5.0),
            ),
            budget_per_student_usd=_float("AI_DAILY_BUDGET_USD_PER_STUDENT", 1.0),
            budget_total_usd=_float("AI_DAILY_BUDGET_USD_TOTAL", 30.0),
            supabase_url=e("NEXT_PUBLIC_SUPABASE_URL", "") or e("SUPABASE_URL", ""),
            supabase_service_role_key=e("SUPABASE_SERVICE_ROLE_KEY", ""),
            azure_speech_key=e("AZURE_SPEECH_KEY", ""),
            azure_speech_region=e("AZURE_SPEECH_REGION", ""),
            asr_provider=e("ASR_PROVIDER", "fake"),
            resend_api_key=e("RESEND_API_KEY", ""),
            email_from=e("EMAIL_FROM", ""),
            app_url=e("APP_URL", "http://localhost:3000"),
            storage_dir=e("LOCAL_STORAGE_DIR", ""),
        )
