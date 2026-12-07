"""Import vocabulary or grammar level lists (CSV) into the vocab / grammar tables.

    uv run python tools/import_dictionary.py vocab path/to/n5.csv --source jlpt-open
    uv run python tools/import_dictionary.py grammar path/to/grammar.csv --source jlpt-grammar

Column names are matched loosely (expression/kanji/word, reading/kana, meaning/english,
jlpt/level/tags). JLPT values like "N5", "JLPT_N5" or "5" are accepted.
Licensed lists that may not be redistributed (e.g. JEV) are imported from data/private/ and never committed.
"""

from __future__ import annotations

import argparse
import csv
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db import connect_factory, transaction  # noqa: E402

ALIASES = {
    "expression": ["expression", "kanji", "word", "surface", "vocab", "japanese"],
    "reading": ["reading", "kana", "hiragana", "furigana"],
    "meaning": ["meaning", "meaning_en", "english", "gloss", "definition"],
    "jlpt": ["jlpt", "level", "tags", "jlpt_level"],
    "pattern": ["pattern", "grammar", "expression"],
    "connection": ["connection", "formation", "structure"],
}


def pick(row: dict[str, str], key: str) -> str:
    lowered = {k.strip().lower(): v for k, v in row.items() if k}
    for name in ALIASES[key]:
        if lowered.get(name):
            return lowered[name].strip()
    return ""


def parse_jlpt(value: str) -> int | None:
    m = re.search(r"N?\s*([1-5])\b", value.upper())
    return int(m.group(1)) if m else None


def read_rows(path: Path):
    with path.open(newline="", encoding="utf-8-sig") as f:
        sample = f.read(4096)
        f.seek(0)
        dialect = csv.Sniffer().sniff(sample, delimiters=",\t;")
        yield from csv.DictReader(f, dialect=dialect)


def import_vocab(conn, path: Path, source: str, default_jlpt: int | None) -> int:
    n = 0
    for row in read_rows(path):
        expr = pick(row, "expression")
        reading = pick(row, "reading") or expr
        if not expr:
            continue
        jlpt = parse_jlpt(pick(row, "jlpt")) or default_jlpt
        conn.execute(
            """insert into public.vocab (surface, reading, lemma, jlpt, meaning_en, source)
               values (%s, %s, %s, %s, %s, %s)
               on conflict (lemma, reading) do update set
                 jlpt = greatest(public.vocab.jlpt, excluded.jlpt),  -- keep the easier level (5 = easiest)
                 meaning_en = coalesce(public.vocab.meaning_en, excluded.meaning_en)""",
            (expr, reading, expr, jlpt, pick(row, "meaning") or None, source),
        )
        n += 1
    return n


def import_grammar(conn, path: Path, source: str, default_jlpt: int | None) -> int:
    n = 0
    for row in read_rows(path):
        pattern = pick(row, "pattern")
        if not pattern:
            continue
        conn.execute(
            """insert into public.grammar (pattern, meaning_en, connection, jlpt)
               values (%s, %s, %s, %s)
               on conflict (pattern) do update set
                 jlpt = coalesce(excluded.jlpt, public.grammar.jlpt),
                 connection = coalesce(excluded.connection, public.grammar.connection)""",
            (
                pattern,
                pick(row, "meaning") or "",
                pick(row, "connection") or None,
                parse_jlpt(pick(row, "jlpt")) or default_jlpt,
            ),
        )
        n += 1
    return n


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser()
    p.add_argument("kind", choices=["vocab", "grammar"])
    p.add_argument("csv", type=Path)
    p.add_argument("--source", default="import")
    p.add_argument("--jlpt", type=int, help="level to use when the file has no level column (e.g. one file per level)")
    p.add_argument("--database-url", default=os.environ.get("DATABASE_URL", ""))
    args = p.parse_args(argv)
    if not args.database_url:
        raise SystemExit("DATABASE_URL is not set")
    with transaction(connect_factory(args.database_url)) as conn:
        if args.kind == "vocab":
            n = import_vocab(conn, args.csv, args.source, args.jlpt)
        else:
            n = import_grammar(conn, args.csv, args.source, args.jlpt)
    print(f"imported {n} {args.kind} rows from {args.csv}")


if __name__ == "__main__":
    main()
