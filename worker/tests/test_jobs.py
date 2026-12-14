"""Job handlers against a real (local) Postgres with all migrations."""

from __future__ import annotations

import json
import uuid

from app.runtime import HANDLERS, run_once
from tools.import_dictionary import main as import_main

from .conftest import DB_URL

FIXTURES = __import__("app.config", fromlist=["REPO_ROOT"]).REPO_ROOT / "data" / "fixtures"


def make_user(sql, name, roles=()):
    uid = str(uuid.uuid4())
    sql(
        "insert into auth.users (id, email, raw_user_meta_data) values (%s, %s, %s)",
        (uid, f"{name}@example.test", json.dumps({"display_name": name})),
    )
    for r in roles:
        sql("insert into public.user_roles (user_id, role) values (%s, %s)", (uid, r))
    return uid


def drain(ctx, limit=50):
    """Runs queued jobs until none are ready."""
    for _ in range(limit):
        if not run_once(ctx):
            return
    raise AssertionError("queue did not drain")


def job_rows(sql, type_):
    return sql("select status, last_error from public.jobs where type = %s", (type_,))


def import_fixtures():
    import_main(["vocab", str(FIXTURES / "vocab_sample.csv"), "--source", "test", "--database-url", DB_URL])
    import_main(["grammar", str(FIXTURES / "grammar_sample.csv"), "--source", "test", "--database-url", DB_URL])


def test_every_documented_job_has_a_handler():
    assert {"notify.send", "data.export", "data.delete"} <= set(HANDLERS)


def test_dictionary_import(db, sql):
    import_fixtures()
    import_fixtures()  # idempotent
    assert sql("select count(*) as n from public.vocab")[0]["n"] == 40
    assert sql("select jlpt from public.vocab where lemma = '預ける'")[0]["jlpt"] == 3
    assert sql("select count(*) as n from public.grammar")[0]["n"] == 12


def test_notification_is_emailed_once(db, sql, ctx):
    ken = make_user(sql, "Ken")
    sql("insert into public.notifications (user_id, kind, channel) values (%s, 'export_ready', 'email')", (ken,))
    drain(ctx)
    assert [m["to"] for m in ctx.mailer.sent] == ["Ken@example.test"]
    assert sql("select sent_at is not null as sent from public.notifications")[0]["sent"]
    assert job_rows(sql, "notify.send") == [{"status": "done", "last_error": None}]


def test_data_requests_export_then_delete(db, sql, ctx):
    ken = make_user(sql, "Ken")
    sql("insert into public.data_requests (user_id, kind) values (%s, 'export')", (ken,))
    drain(ctx)
    path = sql("select result_path, status from public.data_requests")[0]
    assert path["status"] == "done"
    exported = json.loads(ctx.storage.download("exports", path["result_path"]))
    assert exported["profiles"][0]["display_name"] == "Ken"

    sql("insert into public.data_requests (user_id, kind) values (%s, 'delete')", (ken,))
    drain(ctx)
    assert sql("select count(*) as n from auth.users where id = %s", (ken,))[0]["n"] == 0
    assert sql("select count(*) as n from public.audit_log where action = 'data.delete'")[0]["n"] == 1


class BrokenMailer:
    def send(self, to, subject, html):
        raise RuntimeError("network down")


def test_failing_job_is_retried_later(db, sql, ctx):
    ctx.mailer = BrokenMailer()
    ken = make_user(sql, "Ken")
    sql("insert into public.notifications (user_id, kind, channel) values (%s, 'export_ready', 'email')", (ken,))
    run_once(ctx)
    row = sql("select status, attempts, run_after > now() as later from public.jobs where type = 'notify.send'")[0]
    assert row == {"status": "queued", "attempts": 1, "later": True}


def test_unknown_job_fails_for_good(db, sql, ctx):
    sql("select public.enqueue('set.generate', '{}', null)")
    run_once(ctx)
    assert job_rows(sql, "set.generate")[0]["status"] == "failed"


def test_import_levels_from_public_data(db, sql, tmp_path):
    from tools.import_levels import main as import_levels
    from tools.import_levels import write_sql

    # A hand-entered grammar point keeps its own wording.
    sql("insert into public.grammar (pattern, meaning_en, jlpt) values ('です', 'mine', 5)")
    import_levels(["--database-url", DB_URL])
    import_levels(["--database-url", DB_URL])  # idempotent
    (n_vocab,) = sql("select count(*) as n from public.vocab")[0].values()
    assert n_vocab > 8000
    row = sql("select jlpt, variants, common, pos from public.vocab where lemma = '会う'")[0]
    assert row["jlpt"] == 5 and "逢う" in row["variants"] and row["common"] and row["pos"] == "verb"
    assert sql("select jlpt from public.kanji where kanji = '一'")[0]["jlpt"] == 5
    assert sql("select meaning_en from public.grammar where pattern = 'です'")[0]["meaning_en"] == "mine"
    assert sql("select count(*) as n from public.grammar where source = 'wikibooks-jlpt'")[0]["n"] > 250

    files = write_sql(tmp_path)
    assert files and max(f.stat().st_size for f in files) < 200_000
    assert files[0].read_text(encoding="utf-8").startswith("insert into public.vocab")
