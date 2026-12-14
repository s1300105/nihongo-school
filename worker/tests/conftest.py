from __future__ import annotations

import os

import psycopg
import pytest
from psycopg.rows import dict_row

from app import jobs  # noqa: F401 - registers handlers
from app.config import Settings
from app.mail import FakeMailer
from app.runtime import Context
from app.storage import LocalStorage

DB_URL = os.environ.get("TEST_DATABASE_URL", "")

TABLES_TO_CLEAR = [
    "auth.users",
    "public.vocab",
    "public.grammar",
    "public.jobs",
    "public.billing_events",
    "public.audit_log",
]


@pytest.fixture
def db():
    if not DB_URL:
        pytest.skip("TEST_DATABASE_URL is not set (run scripts/db-test.sh --serve)")

    def factory():
        return psycopg.connect(DB_URL, row_factory=dict_row)

    with factory() as conn:
        conn.execute(f"truncate {', '.join(TABLES_TO_CLEAR)} cascade")
        conn.commit()
    return factory


@pytest.fixture
def sql(db):
    """Runs one statement in its own committed transaction and returns all rows."""

    def run(query: str, params=None):
        with db() as conn:
            cur = conn.execute(query, params)
            rows = cur.fetchall() if cur.description else []
            conn.commit()
            return rows

    return run


@pytest.fixture
def ctx(db, tmp_path):
    settings = Settings(storage_dir=str(tmp_path / "storage"))
    return Context(settings=settings, db=db, storage=LocalStorage(tmp_path / "storage"), mailer=FakeMailer())
