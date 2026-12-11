"""Job handlers against a real (local) Postgres with all migrations, and a fake AI."""

from __future__ import annotations

import json
import uuid

from app.runtime import HANDLERS, run_once
from tools.import_dictionary import main as import_main

from .conftest import DB_URL
from .fakes import (
    DIARY,
    GRAMMAR_TAGS,
    PRACTICE_SUMMARY,
    dialogue_set,
    review_pack,
)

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


def create_set(sql, code="S001", status="draft"):
    return sql(
        """insert into public.sets (code, material_type, level, title, status, inputs) values
           (%s, 'dialogue', 'n4', 'Ryokan', %s, %s) returning id""",
        (
            code,
            status,
            json.dumps(
                {
                    "category": "travel",
                    "scene": "Checking in at a ryokan",
                    "characters": {"a": "Alex, tourist", "b": "ryokan staff"},
                    "relationship": "guest and staff",
                    "style": "polite",
                    "variation": "the reservation cannot be found",
                }
            ),
        ),
    )[0]["id"]


def test_every_documented_job_has_a_handler():
    documented = {
        "set.generate",
        "set.level_check",
        "set.tts",
        "set.render_pdf",
        "set.publish",
        "practice.summarize",
        "diary.correct",
        "notify.send",
        "retention.purge",
        "data.export",
        "data.delete",
    }
    assert documented <= set(HANDLERS)


def test_dictionary_import(db, sql):
    import_fixtures()
    import_fixtures()  # idempotent
    assert sql("select count(*) as n from public.vocab")[0]["n"] == 40
    assert sql("select jlpt from public.vocab where lemma = '預ける'")[0]["jlpt"] == 3
    assert sql("select count(*) as n from public.grammar")[0]["n"] == 12


def test_set_pipeline_generate_check_approve_tts_publish(db, sql, ctx, client):
    import_fixtures()
    client.responses.update({"set_content.dialogue": dialogue_set(), "grammar_tags": GRAMMAR_TAGS})
    set_id = create_set(sql)
    sql("select public.enqueue('set.generate', %s, null)", (json.dumps({"set_id": str(set_id)}),))
    drain(ctx)

    assert job_rows(sql, "set.generate")[0]["status"] == "done"
    assert job_rows(sql, "set.level_check")[0]["status"] == "done", job_rows(sql, "set.level_check")
    exprs = sql(
        "select position, expression, vocab_id from public.set_expressions where set_id = %s order by position",
        (set_id,),
    )
    assert len(exprs) == 8 and exprs[4]["expression"] == "預ける" and exprs[4]["vocab_id"] is not None
    c = sql("select checks, body_furigana_html from public.set_contents where set_id = %s", (set_id,))[0]
    assert c["checks"]["uncertain"] == ["Culture point about shoes"]
    assert c["checks"]["grammar"]["items"][0]["pattern"] == "〜てもいいですか"
    assert "<ruby>" in c["body_furigana_html"]
    assert (
        sql("select prompt_version from public.sets where id = %s", (set_id,))[0]["prompt_version"]
        == "set.generate.dialogue/v2"
    )
    # The level-check prompt got the grammar list.
    assert "〜てもいいですか (N5)" in client.calls[1]["messages"][0]["content"]

    # Approval enqueues audio and PDF; run the audio job only (the PDF needs a browser).
    sql("update public.sets set status = 'approved', publish_at = now() - interval '1 minute' where id = %s", (set_id,))
    assert run_once(ctx, ["set.tts"])
    audio = sql("select kind, voice from public.set_audio where set_id = %s", (set_id,))
    assert len(audio) == 17  # body + 8 expressions + 8 examples
    assert len(ctx.tts.calls) == 17 and "ja-JP-KeitaNeural" in ctx.tts.calls[0]
    assert ctx.storage.exists("set-audio", "S001/body.mp3")

    sql("select public.cron_hourly()")
    assert run_once(ctx, ["set.publish"])
    assert sql("select status from public.sets where id = %s", (set_id,))[0]["status"] == "published"
    assert sql("select count(*) as n from public.vocab where first_set_id = %s", (set_id,))[0]["n"] >= 1


def test_generate_refuses_non_draft(db, sql, ctx, client):
    set_id = create_set(sql, status="review")
    sql("select public.enqueue('set.generate', %s, null)", (json.dumps({"set_id": str(set_id)}),))
    run_once(ctx)
    row = job_rows(sql, "set.generate")[0]
    assert row["status"] == "failed" and "draft" in row["last_error"]
    assert client.calls == []


def setup_set(sql):
    set_id = create_set(sql, status="published")
    from .fakes import EXPRESSIONS

    for i, e in enumerate(EXPRESSIONS, start=1):
        sql(
            """insert into public.set_expressions (set_id, position, expression, reading, meaning_en, example_ja,
               example_en) values (%s, %s, %s, %s, %s, %s, %s)""",
            (set_id, i, *e),
        )
    sql(
        "insert into public.set_contents (set_id, body, practice) values (%s, '{}', %s)",
        (set_id, json.dumps(dialogue_set()["practice"])),
    )
    emma = make_user(sql, "Emma")
    ken = make_user(sql, "Ken")
    return {"set": set_id, "emma": emma, "ken": ken}


def test_practice_summary_saves_auto_mistakes_and_correct_uses(db, sql, ctx, client):
    t = setup_set(sql)
    client.responses["practice_summary"] = PRACTICE_SUMMARY
    sid = sql(
        "insert into public.practice_sessions (student_id, set_id, status) values (%s, %s, 'finished') returning id",
        (t["emma"], t["set"]),
    )[0]["id"]
    sql(
        "insert into public.practice_messages (session_id, role, content) values (%s, 'assistant', 'Hi'),"
        " (%s, 'user', 'I am Emma. 荷物を預かってもいいですか')",
        (sid, sid),
    )
    sql("select public.enqueue('practice.summarize', %s, null)", (json.dumps({"session_id": str(sid)}),))
    drain(ctx)
    s = sql("select summary from public.practice_sessions where id = %s", (sid,))[0]["summary"]
    assert s["tip_en"] and len(s["mistake_ids"]) == 1
    assert "Emma" not in client.calls[0]["messages"][0]["content"]
    assert sql("select status from public.mistakes where source = 'practice'")[0]["status"] == "auto"
    # The set's review opens right after practice: a card per expression and one for the mistake.
    cards = sql("select kind, count(*) as n from public.cards where student_id = %s group by kind", (t["emma"],))
    assert {r["kind"]: r["n"] for r in cards} == {"expression": 8, "mistake": 1}
    assert (
        sql("select count(*) as n from public.student_items where student_id = %s and correct_uses = 1", (t["emma"],))[
            0
        ]["n"]
        == 2
    )


def test_idle_practice_is_abandoned_and_summarized(db, sql, ctx, client):
    t = setup_set(sql)
    client.responses["practice_summary"] = PRACTICE_SUMMARY
    sid = sql(
        "insert into public.practice_sessions (student_id, set_id, last_activity_at) values "
        "(%s, %s, now() - interval '25 hours') returning id",
        (t["emma"], t["set"]),
    )[0]["id"]
    sql("select public.cron_hourly()")
    assert sql("select status from public.practice_sessions where id = %s", (sid,))[0]["status"] == "abandoned"
    drain(ctx)
    assert sql("select summary from public.practice_sessions where id = %s", (sid,))[0]["summary"] == {"empty": True}
    assert client.calls == []  # no AI call for an empty session


def test_diary_correction(db, sql, ctx, client):
    t = setup_set(sql)
    client.responses["diary_correction"] = DIARY
    sql(
        "insert into public.diary_entries (student_id, set_id, text) values (%s, %s, '週末は京都で行きました。')",
        (t["emma"], t["set"]),
    )
    drain(ctx)
    assert sql("select correction from public.diary_entries")[0]["correction"]["corrected_text"]
    assert sql("select count(*) as n from public.mistakes where source = 'diary'")[0]["n"] == 1


def test_practice_summary_updates_mastery_and_patterns(db, sql, ctx, client):
    t = setup_set(sql)
    client.responses["practice_summary"] = PRACTICE_SUMMARY
    expr = sql("select id from public.set_expressions where set_id = %s and position = 1", (t["set"],))[0]["id"]
    sql(
        "insert into public.student_items (student_id, item_type, item_id, correct_uses) values (%s,'expression',%s,1)",
        (t["emma"], expr),
    )
    sql(
        """insert into public.cards (student_id, kind, set_id, expression_position, front, back, fsrs)
           values (%s, 'expression', %s, 1, 'f', 'b', '{"stability": 30}')""",
        (t["emma"], t["set"]),
    )
    for _ in range(3):
        sql(
            """insert into public.mistakes (student_id, source, source_id, said, correct, type, note_en, status)
               values (%s, 'practice', gen_random_uuid(), 'a', 'b', 'particle', 'n', 'auto')""",
            (t["emma"],),
        )
    sid = sql(
        "insert into public.practice_sessions (student_id, set_id, status) values (%s, %s, 'finished') returning id",
        (t["emma"], t["set"]),
    )[0]["id"]
    sql("insert into public.practice_messages (session_id, role, content) values (%s, 'user', 'はい')", (sid,))
    sql("select public.enqueue('practice.summarize', %s, null)", (json.dumps({"session_id": str(sid)}),))
    drain(ctx)
    assert sql("select status from public.student_items where item_id = %s", (expr,))[0]["status"] == "acquired"
    assert sql("select label, occurrences from public.mistake_patterns")[0] == {"label": "Particles", "occurrences": 3}


def test_retention_purge_and_data_requests(db, sql, ctx):
    t = setup_set(sql)
    ctx.storage.upload("practice-audio", "old.webm", b"x", "audio/webm")
    sid = sql(
        "insert into public.practice_sessions (student_id, set_id, status) values (%s, %s, 'finished') returning id",
        (t["emma"], t["set"]),
    )[0]["id"]
    sql(
        """insert into public.practice_messages (session_id, role, content, audio_path, created_at)
           values (%s, 'user', 'はい', 'old.webm', now() - interval '31 days')""",
        (sid,),
    )
    sql("delete from public.jobs")
    sql("select public.enqueue('retention.purge', '{}', null)")
    drain(ctx)
    assert sql("select audio_path from public.practice_messages")[0]["audio_path"] is None
    assert not ctx.storage.exists("practice-audio", "old.webm")

    sql("insert into public.data_requests (user_id, kind) values (%s, 'export')", (t["ken"],))
    drain(ctx)
    path = sql("select result_path, status from public.data_requests")[0]
    assert path["status"] == "done"
    exported = json.loads(ctx.storage.download("exports", path["result_path"]))
    assert exported["profiles"][0]["display_name"] == "Ken"

    sql("insert into public.data_requests (user_id, kind) values (%s, 'delete')", (t["ken"],))
    drain(ctx)
    assert sql("select count(*) as n from auth.users where id = %s", (t["ken"],))[0]["n"] == 0
    assert sql("select count(*) as n from public.audit_log where action = 'data.delete'")[0]["n"] == 1


def test_budget_stops_ai_calls(db, sql, ctx, client):
    t = setup_set(sql)
    client.responses["diary_correction"] = DIARY
    sql("insert into public.ai_calls (job_type, model, student_id, cost_usd) values ('x', 'm', %s, 5)", (t["emma"],))
    sql("insert into public.diary_entries (student_id, text) values (%s, 'テスト')", (t["emma"],))
    drain(ctx)
    row = job_rows(sql, "diary.correct")[0]
    assert row["status"] == "failed" and "budget" in row["last_error"]
    assert client.calls == []


def test_failing_job_is_retried_later(db, sql, ctx, client):
    client.responses["diary_correction"] = lambda user: (_ for _ in ()).throw(RuntimeError("network down"))
    t = setup_set(sql)
    sql("insert into public.diary_entries (student_id, text) values (%s, 'テスト')", (t["emma"],))
    run_once(ctx)
    row = sql("select status, attempts, run_after > now() as later from public.jobs where type = 'diary.correct'")[0]
    assert row == {"status": "queued", "attempts": 1, "later": True}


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


def test_review_pack_on_approval(db, sql, ctx, client):
    client.responses.update({"review_pack": review_pack()})
    set_id = create_set(sql, status="review")
    from .fakes import EXPRESSIONS

    for i, e in enumerate(EXPRESSIONS, start=1):
        sql(
            """insert into public.set_expressions (set_id, position, expression, reading, meaning_en, example_ja,
               example_en) values (%s, %s, %s, %s, %s, %s, %s)""",
            (set_id, i, *e),
        )
    sql("update public.sets set status = 'approved' where id = %s", (set_id,))
    assert run_once(ctx, ["set.review_pack"])
    assert job_rows(sql, "set.review_pack")[0]["status"] == "done"
    pack = sql("select content, prompt_version from public.review_packs where set_id = %s", (set_id,))[0]
    assert pack["prompt_version"] == "set.review_pack/v1"
    c = pack["content"]
    assert [e["position"] for e in c["expressions"]] == list(range(1, 9))  # the unknown position is dropped
    assert len(c["grammar_drill"]) == 1  # the drill with a wrong answer index is dropped
    assert [q["kind"] for q in c["quiz"]] == ["choose", "order"]  # broken order and duplicate choices dropped
    assert "予約している" in client.calls[-1]["messages"][0]["content"]
