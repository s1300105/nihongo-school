"""Load data/levels/*.csv (vocab, kanji, grammar) into the database.

    uv run python tools/import_levels.py                  # uses DATABASE_URL
    uv run python tools/import_levels.py --sql out/       # writes SQL files instead (for the SQL editor / MCP)

Existing rows are updated; a word's or grammar point's first_set_id is kept, and grammar
entered by hand (source 'manual') is left alone.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

DATA = Path(__file__).resolve().parents[2] / "data" / "levels"
VOCAB_SOURCE = "jlpt-waller"
KANJI_SOURCE = "jlpt-waller"
GRAMMAR_SOURCE = "wikibooks-jlpt"


def _int(v: str) -> int | None:
    return int(v) if v.strip().isdigit() else None


def vocab_rows(folder: Path = DATA) -> list[dict]:
    with (folder / "vocab.csv").open(encoding="utf-8") as f:
        return [
            {
                "surface": r["lemma"],
                "reading": r["reading"],
                "lemma": r["lemma"],
                "pos": r["pos"] or None,
                "jlpt": _int(r["jlpt"]),
                "meaning_en": r["meaning_en"] or None,
                "source": VOCAB_SOURCE,
                "variants": [v for v in r["variants"].split("|") if v],
                "common": r["common"] == "1",
                "frequency_rank": _int(r["frequency_rank"]),
                "usually_kana": r["usually_kana"] == "1",
                "jmdict_seq": _int(r["jmdict_seq"]),
            }
            for r in csv.DictReader(f)
        ]


def kanji_rows(folder: Path = DATA) -> list[dict]:
    with (folder / "kanji.csv").open(encoding="utf-8") as f:
        return [{"kanji": r["kanji"], "jlpt": _int(r["jlpt"]), "source": KANJI_SOURCE} for r in csv.DictReader(f)]


def grammar_rows(folder: Path = DATA) -> list[dict]:
    with (folder / "grammar.csv").open(encoding="utf-8") as f:
        return [
            {
                "pattern": r["pattern"],
                "jlpt": _int(r["jlpt"]),
                "meaning_en": r["meaning_en"],
                "connection": r["connection"] or None,
                "example_ja": r["example_ja"] or None,
                "example_en": r["example_en"] or None,
                "source": GRAMMAR_SOURCE,
            }
            for r in csv.DictReader(f)
        ]


VOCAB_SQL = """insert into public.vocab (surface, reading, lemma, pos, jlpt, meaning_en, source, variants, common,
  frequency_rank, usually_kana, jmdict_seq)
select surface, reading, lemma, pos, jlpt, meaning_en, source, variants, common,
  frequency_rank, usually_kana, jmdict_seq
from jsonb_populate_recordset(null::public.vocab, %s::jsonb)
on conflict (lemma, reading) do update set
  pos = excluded.pos, jlpt = excluded.jlpt, meaning_en = coalesce(excluded.meaning_en, public.vocab.meaning_en),
  source = excluded.source, variants = excluded.variants, common = excluded.common,
  frequency_rank = excluded.frequency_rank, usually_kana = excluded.usually_kana,
  jmdict_seq = excluded.jmdict_seq"""

KANJI_SQL = """insert into public.kanji (kanji, jlpt, source)
select kanji, jlpt, source from jsonb_populate_recordset(null::public.kanji, %s::jsonb)
on conflict (kanji) do update set jlpt = excluded.jlpt, source = excluded.source"""

GRAMMAR_SQL = """insert into public.grammar (pattern, jlpt, meaning_en, connection, example_ja, example_en, source)
select pattern, jlpt, meaning_en, connection, example_ja, example_en, source
from jsonb_populate_recordset(null::public.grammar, %s::jsonb)
on conflict (pattern) do update set jlpt = excluded.jlpt, meaning_en = excluded.meaning_en,
  connection = excluded.connection, example_ja = excluded.example_ja, example_en = excluded.example_en,
  source = excluded.source
where public.grammar.source <> 'manual'"""

TABLES = [("vocab", vocab_rows, VOCAB_SQL), ("kanji", kanji_rows, KANJI_SQL), ("grammar", grammar_rows, GRAMMAR_SQL)]


def chunks(rows: list[dict], max_bytes: int):
    batch: list[dict] = []
    size = 0
    for r in rows:
        n = len(json.dumps(r, ensure_ascii=False).encode())
        if batch and size + n > max_bytes:
            yield batch
            batch, size = [], 0
        batch.append(r)
        size += n
    if batch:
        yield batch


def load(conn, folder: Path = DATA) -> dict[str, int]:
    counts = {}
    for name, read, sql in TABLES:
        rows = read(folder)
        for batch in chunks(rows, 500_000):
            conn.execute(sql, (json.dumps(batch, ensure_ascii=False),))
        counts[name] = len(rows)
    return counts


def write_sql(out: Path, folder: Path = DATA, max_bytes: int = 90_000) -> list[Path]:
    """SQL files of at most ~max_bytes each, for pasting into the SQL editor."""
    out.mkdir(parents=True, exist_ok=True)
    files = []
    for name, read, sql in TABLES:
        for i, batch in enumerate(chunks(read(folder), max_bytes), start=1):
            literal = json.dumps(batch, ensure_ascii=False).replace("'", "''")
            path = out / f"{name}_{i:02d}.sql"
            path.write_text(sql.replace("%s", f"'{literal}'") + ";\n", encoding="utf-8")
            files.append(path)
    return files


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--sql", type=Path, help="write SQL files to this folder instead of loading")
    p.add_argument("--data", type=Path, default=DATA)
    p.add_argument("--database-url", default=os.environ.get("DATABASE_URL", ""))
    args = p.parse_args(argv)
    if args.sql:
        files = write_sql(args.sql, args.data)
        print(f"wrote {len(files)} SQL files to {args.sql}")
        return
    if not args.database_url:
        raise SystemExit("DATABASE_URL is not set")
    from app.db import connect_factory, transaction

    with transaction(connect_factory(args.database_url)) as conn:
        counts = load(conn, args.data)
    print("imported", counts)


if __name__ == "__main__":
    main()
