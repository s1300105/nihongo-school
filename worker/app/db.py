"""Database access. The worker connects with the service role (RLS does not apply)."""

from __future__ import annotations

from collections.abc import Callable, Iterator
from contextlib import contextmanager

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

ConnFactory = Callable[[], psycopg.Connection]

__all__ = ["ConnFactory", "Jsonb", "connect_factory", "transaction"]


def connect_factory(database_url: str) -> ConnFactory:
    def connect() -> psycopg.Connection:
        return psycopg.connect(database_url, row_factory=dict_row)

    return connect


@contextmanager
def transaction(factory: ConnFactory) -> Iterator[psycopg.Connection]:
    """Opens a connection, commits on success, rolls back on error."""
    conn = factory()
    try:
        with conn.transaction():
            yield conn
    finally:
        conn.close()
