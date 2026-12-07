"""Entry point: `uv run nihongo-worker` (all job types) or `--types set.generate,set.tts`."""

from __future__ import annotations

import argparse
import logging

from . import jobs  # noqa: F401 - registers handlers
from .ai import AI
from .config import Settings
from .db import connect_factory
from .mail import make_mailer
from .runtime import Context, run_forever, run_once
from .speech import make_asr, make_tts
from .storage import LocalStorage, SupabaseStorage


def build_context(settings: Settings) -> Context:
    db = connect_factory(settings.database_url)
    if settings.supabase_url and settings.supabase_service_role_key:
        storage = SupabaseStorage(settings.supabase_url, settings.supabase_service_role_key)
    else:
        storage = LocalStorage(settings.storage_dir or ".tmp/storage")
    return Context(
        settings=settings,
        db=db,
        ai=AI(settings, db),
        storage=storage,
        tts=make_tts(settings.azure_speech_key, settings.azure_speech_region),
        asr=make_asr(settings.asr_provider),
        mailer=make_mailer(settings.resend_api_key, settings.email_from),
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--types", help="comma-separated job types to handle (default: all)")
    parser.add_argument("--once", action="store_true", help="run at most one job and exit")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    settings = Settings.from_env()
    if not settings.database_url:
        raise SystemExit("DATABASE_URL is not set")
    ctx = build_context(settings)
    types = args.types.split(",") if args.types else None
    if args.once:
        run_once(ctx, types)
    else:
        run_forever(ctx, types)


if __name__ == "__main__":
    main()
