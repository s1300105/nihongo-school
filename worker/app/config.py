"""Settings read from environment variables (see .env.example at the repository root)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class Settings:
    database_url: str = ""
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    resend_api_key: str = ""
    email_from: str = ""
    app_url: str = "http://localhost:3000"
    storage_dir: str = ""

    @classmethod
    def from_env(cls) -> Settings:
        e = os.environ.get
        return cls(
            database_url=e("DATABASE_URL", ""),
            supabase_url=e("NEXT_PUBLIC_SUPABASE_URL", "") or e("SUPABASE_URL", ""),
            supabase_service_role_key=e("SUPABASE_SERVICE_ROLE_KEY", ""),
            resend_api_key=e("RESEND_API_KEY", ""),
            email_from=e("EMAIL_FROM", ""),
            app_url=e("APP_URL", "http://localhost:3000"),
            storage_dir=e("LOCAL_STORAGE_DIR", ""),
        )
