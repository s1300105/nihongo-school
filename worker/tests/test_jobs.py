"""Job handlers against a real (local) Postgres with all migrations, and a fake AI."""

from __future__ import annotations

import json
import uuid
from datetime import date, timedelta

from app.runtime import HANDLERS, run_once
from tools.import_dictionary import main as import_main

from .conftest import DB_URL
from .fakes import (
    CARDS_DRILLS,
    DIARY,
    GRAMMAR_TAGS,
    PRACTICE_SUMMARY,
    WEEKLY,
    dialogue_set,
    lesson_brief,
    mistake_list,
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
        if r == "teacher":
            sql("insert into public.teachers (id) values (%s)", (uid,))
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
        "recording.process",
        "lesson.analyze",
        "lesson.cards",
        "practice.summarize",
        "diary.correct",
        "brief.generate",
        "report.weekly",
        "notify.send",
        "payouts.calculate",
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
        == "set.generate.dialogue/v1"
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


def setup_lesson(sql):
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
    teacher = make_user(sql, "Sensei", ["teacher"])
    emma = make_user(sql, "Emma")
    ken = make_user(sql, "Ken")
    gid = sql(
        """insert into public.groups (name, level, teacher_id, weekday, start_time, timezone, status)
                 values ('Wed', 'n4', %s, 3, '20:00', 'Asia/Tokyo', 'active') returning id""",
        (teacher,),
    )[0]["id"]
    for s in (emma, ken):
        sql("insert into public.group_members (group_id, student_id) values (%s, %s)", (gid, s))
    lesson = sql(
        """insert into public.lessons (group_id, set_id, starts_at, teacher_id, status)
                    values (%s, %s, now() + interval '20 hours', %s, 'scheduled') returning id""",
        (gid, set_id, teacher),
    )[0]["id"]
    return {"set": set_id, "teacher": teacher, "emma": emma, "ken": ken, "group": gid, "lesson": lesson}


def test_lesson_pipeline_brief_recordings_analysis_approval_cards(db, sql, ctx, client):
    t = setup_lesson(sql)
    client.responses.update({"lesson_brief": lesson_brief, "mistake_list": mistake_list, "cards_drills": CARDS_DRILLS})

    # Brief: enqueued by the 15-minute cron for lessons within 24 hours.
    assert sql("select public.cron_enqueue_briefs() as n")[0]["n"] == 1
    drain(ctx)
    brief = sql("select content from public.lesson_briefs where lesson_id = %s", (t["lesson"],))[0]["content"]
    assert {s["student_id"] for s in brief["students"]} == {t["emma"], t["ken"]}
    assert {s["name"] for s in brief["students"]} == {"Emma", "Ken"}
    sent = client.calls[0]["messages"][0]["content"]
    assert "Emma" not in sent and "Ken" not in sent, "names must be pseudonymized"
    assert (
        sql(
            "select count(*) as n from public.notifications where user_id = %s and kind = 'brief_ready'",
            (t["teacher"],),
        )[0]["n"]
        == 2
    )

    # Recordings (text fixtures for the fake transcriber), one per participant.
    sql("update public.lessons set status = 'held' where id = %s", (t["lesson"],))
    for label, sid, text in [
        ("teacher", None, "はい、始めましょう。"),
        ("emma", t["emma"], "大浴場がどこ\n予約するです"),
        ("ken", t["ken"], "朝ご飯は付いていますか"),
    ]:
        path = f"lessons/{t['lesson']}/{label}.txt"
        ctx.storage.upload("recordings", path, text.encode(), "text/plain")
        sql(
            "insert into public.recordings (lesson_id, student_id, participant_label, storage_path) values (%s,%s,%s,%s)",
            (t["lesson"], sid, label, path),
        )
    drain(ctx)
    assert all(r["status"] == "done" for r in job_rows(sql, "recording.process"))
    assert job_rows(sql, "lesson.analyze")[0]["status"] == "done", job_rows(sql, "lesson.analyze")
    assert sql("select status from public.lessons where id = %s", (t["lesson"],))[0]["status"] == "awaiting_approval"
    pending = sql(
        "select id, maybe_asr_error from public.mistakes where source_id = %s and status = 'pending'", (t["lesson"],)
    )
    assert len(pending) == 4 and sum(m["maybe_asr_error"] for m in pending) == 2
    q = sql(
        "select student_talk_ratio, brief_followthrough from public.lesson_quality where lesson_id = %s", (t["lesson"],)
    )[0]
    assert 0 < q["student_talk_ratio"] < 1
    assert sql("select good_moments from public.lesson_attendance where student_id = %s", (t["emma"],))[0][
        "good_moments"
    ][0]["quote"]

    # Teacher approves one and rejects the rest, then finishes.
    sql("update public.mistakes set status = 'rejected' where source_id = %s", (t["lesson"],))
    sql(
        """update public.mistakes set status = 'approved' where id = (select id from public.mistakes
           where source_id = %s and student_id = %s and type = 'particle')""",
        (t["lesson"], t["emma"]),
    )
    sql("select public.finish_lesson_approval(%s)", (t["lesson"],))
    drain(ctx)
    assert job_rows(sql, "lesson.cards")[0]["status"] == "done", job_rows(sql, "lesson.cards")
    cards = sql("select kind, count(*) as n from public.cards where student_id = %s group by kind", (t["emma"],))
    assert {r["kind"]: r["n"] for r in cards} == {"expression": 8, "mistake": 1}
    assert (
        sql("select count(*) as n from public.cards where student_id = %s and kind = 'mistake'", (t["ken"],))[0]["n"]
        == 0
    )
    drills = sql("select kind, available_from from public.drills where student_id = %s order by kind", (t["emma"],))
    assert [d["kind"] for d in drills] == ["cloze", "fix"]

    # Re-running lesson.cards does not duplicate anything.
    sql("update public.jobs set status = 'queued', attempts = 0 where type = 'lesson.cards'")
    drain(ctx)
    assert sql("select count(*) as n from public.cards where student_id = %s", (t["emma"],))[0]["n"] == 9


def test_live_for_a_unit_uses_bookings_and_the_unit_sets(db, sql, ctx, client):
    t = setup_lesson(sql)
    client.responses.update({"lesson_brief": lesson_brief, "mistake_list": mistake_list, "cards_drills": CARDS_DRILLS})
    unit = sql(
        """insert into public.units (rank, position, title, goal, lessons)
           select level, (select coalesce(max(position), 0) + 1 from public.units u where u.rank = s.level),
                  'At the hotel', 'Check in and ask about the room.', 1
           from public.sets s where id = %s
           returning id""",
        (t["set"],),
    )[0]["id"]
    sql("update public.sets set unit_id = %s, unit_lesson = 1 where id = %s", (unit, t["set"]))
    live = sql(
        """insert into public.lessons (group_id, unit_id, starts_at, teacher_id, status)
           values (null, %s, now() + interval '20 hours', %s, 'scheduled') returning id""",
        (unit, t["teacher"]),
    )[0]["id"]
    # Only Emma booked the Live (Ken is in the group, not in this lesson).
    sql(
        "insert into public.lesson_bookings (lesson_id, student_id, unit_id) values (%s, %s, %s)",
        (live, t["emma"], unit),
    )
    sql("delete from public.lessons where id = %s", (t["lesson"],))

    assert sql("select public.cron_enqueue_briefs() as n")[0]["n"] == 1
    drain(ctx)
    brief = sql("select content from public.lesson_briefs where lesson_id = %s", (live,))[0]["content"]
    assert {s["student_id"] for s in brief["students"]} == {t["emma"]}
    assert "This unit's expressions" in client.calls[0]["messages"][0]["content"]

    sql("update public.lessons set status = 'held' where id = %s", (live,))
    path = f"lessons/{live}/emma.txt"
    ctx.storage.upload("recordings", path, "大浴場がどこ\n予約するです".encode(), "text/plain")
    sql(
        "insert into public.recordings (lesson_id, student_id, participant_label, storage_path) values (%s,%s,%s,%s)",
        (live, t["emma"], "emma", path),
    )
    drain(ctx)
    assert sql("select status from public.lessons where id = %s", (live,))[0]["status"] == "awaiting_approval"
    assert sql("select attended from public.lesson_attendance where lesson_id = %s", (live,))[0]["attended"]

    sql("update public.mistakes set status = 'approved' where source_id = %s", (live,))
    sql("select public.finish_lesson_approval(%s)", (live,))
    drain(ctx)
    cards = sql("select kind, set_id, lesson_id from public.cards where student_id = %s", (t["emma"],))
    assert cards and all(c["kind"] == "mistake" and c["lesson_id"] == live and c["set_id"] is None for c in cards)
    drills = sql("select lesson_id from public.drills where student_id = %s", (t["emma"],))
    assert len(drills) == 2 and all(d["lesson_id"] == live for d in drills)


def test_practice_summary_saves_auto_mistakes_and_correct_uses(db, sql, ctx, client):
    t = setup_lesson(sql)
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
    t = setup_lesson(sql)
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
    t = setup_lesson(sql)
    client.responses["diary_correction"] = DIARY
    sql(
        "insert into public.diary_entries (student_id, set_id, text) values (%s, %s, '週末は京都で行きました。')",
        (t["emma"], t["set"]),
    )
    drain(ctx)
    assert sql("select correction from public.diary_entries")[0]["correction"]["corrected_text"]
    assert sql("select count(*) as n from public.mistakes where source = 'diary'")[0]["n"] == 1


def test_weekly_report_mastery_and_patterns(db, sql, ctx, client):
    t = setup_lesson(sql)
    client.responses["weekly_report"] = WEEKLY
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
    sql("update public.lesson_attendance set teacher_comment = 'Great job!'")
    week = date.today() - timedelta(days=date.today().weekday())
    sql(
        "select public.enqueue('report.weekly', %s, null)",
        (json.dumps({"student_id": t["emma"], "week_start": week.isoformat()}),),
    )
    drain(ctx)
    r = sql("select content from public.weekly_reports where student_id = %s", (t["emma"],))[0]["content"]
    assert r["acquired_this_week"] == [{"expression": "予約している", "meaning_en": "to have a reservation"}]
    assert r["recurring_pattern"]["label"] == "Particles"
    assert r["text"]["next_goal_en"]
    assert sql("select status from public.student_items where item_id = %s", (expr,))[0]["status"] == "acquired"
    assert sql("select occurrences from public.mistake_patterns")[0]["occurrences"] == 3
    # Email notification was queued and is sent by notify.send.
    assert ctx.mailer.sent and ctx.mailer.sent[0]["to"] == "Emma@example.test"


def test_payouts(db, sql, ctx):
    t = setup_lesson(sql)
    month = date.today().replace(day=1)
    sql(
        "update public.lessons set status = 'approved', starts_at = %s where id = %s",
        (month + timedelta(days=2), t["lesson"]),
    )
    sql("select public.enqueue('payouts.calculate', %s, null)", (json.dumps({"month": month.isoformat()}),))
    drain(ctx)
    p = sql("select lessons_count, amount_jpy from public.teacher_payouts")[0]
    assert p["lessons_count"] == 1 and p["amount_jpy"] == 3500


def test_retention_purge_and_data_requests(db, sql, ctx):
    t = setup_lesson(sql)
    ctx.storage.upload("recordings", "old.txt", b"x", "text/plain")
    sql(
        """insert into public.recordings (lesson_id, student_id, participant_label, storage_path, status, delete_after)
           values (%s, %s, 'emma', 'old.txt', 'transcribed', now() - interval '1 day')""",
        (t["lesson"], t["emma"]),
    )
    sql("delete from public.jobs")
    sql("select public.enqueue('retention.purge', '{}', null)")
    drain(ctx)
    assert sql("select count(*) as n from public.recordings")[0]["n"] == 0
    assert not ctx.storage.exists("recordings", "old.txt")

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
    t = setup_lesson(sql)
    client.responses["diary_correction"] = DIARY
    sql("insert into public.ai_calls (job_type, model, student_id, cost_usd) values ('x', 'm', %s, 5)", (t["emma"],))
    sql("insert into public.diary_entries (student_id, text) values (%s, 'テスト')", (t["emma"],))
    drain(ctx)
    row = job_rows(sql, "diary.correct")[0]
    assert row["status"] == "failed" and "budget" in row["last_error"]
    assert client.calls == []


def test_failing_job_is_retried_later(db, sql, ctx, client):
    client.responses["diary_correction"] = lambda user: (_ for _ in ()).throw(RuntimeError("network down"))
    t = setup_lesson(sql)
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
