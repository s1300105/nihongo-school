"""Lesson jobs: recording.process, brief.generate, lesson.analyze, lesson.cards."""

from __future__ import annotations

from datetime import timedelta

from ..db import Jsonb, transaction
from ..prompts import load_prompt
from ..pseudonym import Pseudonymizer
from ..runtime import Context, PermanentError, enqueue, job
from .common import dumps, expressions_block, require
from .practice import insert_mistakes, record_correct_uses


def notify(conn, user_id, kind: str, payload: dict, email: bool = True) -> None:
    conn.execute(
        "insert into public.notifications (user_id, kind, channel, payload) values (%s, %s, 'in_app', %s)",
        (user_id, kind, Jsonb(payload)),
    )
    if email:
        conn.execute(
            "insert into public.notifications (user_id, kind, channel, payload) values (%s, %s, 'email', %s)",
            (user_id, kind, Jsonb(payload)),
        )


def _lesson(conn, lesson_id):
    return require(
        conn.execute(
            """select l.*, coalesce(g.name, 'Live: ' || u.title) as group_name, coalesce(g.level, u.rank) as level,
                  g.teacher_id as group_teacher_id
           from public.lessons l left join public.groups g on g.id = l.group_id
           left join public.units u on u.id = l.unit_id where l.id = %s""",
            (lesson_id,),
        ).fetchone(),
        "lesson",
    )


def _members(conn, lesson: dict) -> list[dict]:
    """A group lesson's members, or the students who booked a Live."""
    if lesson["group_id"] is None:
        return conn.execute(
            """select b.student_id, p.display_name from public.lesson_bookings b
               join public.profiles p on p.id = b.student_id
               where b.lesson_id = %s order by b.booked_at, b.student_id""",
            (lesson["id"],),
        ).fetchall()
    return conn.execute(
        """select gm.student_id, p.display_name from public.group_members gm
           join public.profiles p on p.id = gm.student_id
           where gm.group_id = %s and (gm.left_on is null or gm.left_on >= current_date)
           order by gm.joined_on, gm.student_id""",
        (lesson["group_id"],),
    ).fetchall()


def _expressions(conn, lesson: dict) -> list[dict]:
    """The lesson's expressions: its set's, or for a Live every set of the unit, numbered in one list.
    Each keeps its set and its position in the set (set_position) for recording correct uses."""
    if lesson["set_id"]:
        rows = conn.execute(
            "select * from public.set_expressions where set_id = %s order by position", (lesson["set_id"],)
        ).fetchall()
    elif lesson["unit_id"]:
        rows = conn.execute(
            """select e.* from public.set_expressions e join public.sets s on s.id = e.set_id
               where s.unit_id = %s and s.status = 'published' order by s.unit_lesson, e.position""",
            (lesson["unit_id"],),
        ).fetchall()
    else:
        rows = []
    return [{**e, "set_position": e["position"], "position": i} for i, e in enumerate(rows, 1)]


def _record_uses(conn, student_id, exprs: list[dict], positions: list[int]) -> None:
    by_set: dict = {}
    for n in positions:
        if 1 <= n <= len(exprs):
            by_set.setdefault(exprs[n - 1]["set_id"], []).append(exprs[n - 1]["set_position"])
    for set_id, pos in by_set.items():
        record_correct_uses(conn, student_id, set_id, pos)


def _what(lesson: dict) -> str:
    return "This unit's expressions" if lesson["set_id"] is None and lesson["unit_id"] else "This week's expressions"


# --------------------------------------------------------------------------------------------
@job("recording.process")
def process_recording(ctx: Context, payload: dict) -> None:
    from ..audio import clean

    rec_id = payload["recording_id"]
    with transaction(ctx.db) as conn:
        r = require(conn.execute("select * from public.recordings where id = %s", (rec_id,)).fetchone(), "recording")
    if r["status"] == "transcribed":
        return
    raw = ctx.storage.download("recordings", r["storage_path"])
    path = r["storage_path"]
    if path.endswith(".txt"):
        # Development fixture: the "recording" is already text for the fake transcriber.
        audio, mime = raw, "text/plain"
        duration = None
    else:
        suffix = "." + path.rsplit(".", 1)[-1] if "." in path else ".webm"
        audio, duration = clean(raw, suffix)
        mime = "audio/ogg"
        ctx.storage.upload("recordings", path, audio, "audio/ogg")
    transcript = ctx.asr.transcribe(audio, mime)
    if duration is None:
        duration = sum(s["end_ms"] - s["start_ms"] for s in transcript.segments)
    with transaction(ctx.db) as conn:
        conn.execute(
            """insert into public.transcripts (recording_id, text, segments, provider) values (%s, %s, %s, %s)
               on conflict (recording_id) do update set text = excluded.text, segments = excluded.segments,
                 provider = excluded.provider""",
            (rec_id, transcript.text, Jsonb(transcript.segments), transcript.provider),
        )
        conn.execute(
            "update public.recordings set status = 'transcribed', duration_ms = %s where id = %s", (duration, rec_id)
        )
        # Lock the lesson row so two recordings finishing together enqueue the analysis once.
        lesson = conn.execute(
            "select id, status from public.lessons where id = %s for update", (r["lesson_id"],)
        ).fetchone()
        pending = conn.execute(
            "select count(*) as n from public.recordings where lesson_id = %s and status <> 'transcribed'",
            (r["lesson_id"],),
        ).fetchone()["n"]
        if pending == 0 and lesson["status"] in ("scheduled", "held", "processing"):
            conn.execute("update public.lessons set status = 'processing' where id = %s", (lesson["id"],))
            enqueue(conn, "lesson.analyze", {"lesson_id": str(lesson["id"])}, f"lesson.analyze:{lesson['id']}")


# --------------------------------------------------------------------------------------------
def gather_brief_input(conn, lesson: dict, members: list[dict], p: Pseudonymizer) -> str:
    exprs = _expressions(conn, lesson)
    set_ids = sorted({str(e["set_id"]) for e in exprs}) or ([str(lesson["set_id"])] if lesson["set_id"] else [])
    blocks = []
    for m in members:
        sid = m["student_id"]
        preps = conn.execute(
            "select * from public.prep_progress where student_id = %s and set_id = any(%s::uuid[])", (sid, set_ids)
        ).fetchall()
        sessions = conn.execute(
            """select status, summary from public.practice_sessions
               where student_id = %s and set_id = any(%s::uuid[]) order by started_at""",
            (sid, set_ids),
        ).fetchall()
        prep_done = bool(set_ids) and sum(1 for x in preps if x["completed_at"]) >= len(set_ids)
        prep = preps[-1] if len(preps) == 1 else None
        acc = conn.execute(
            """select count(*) as n, avg(case when r.rating >= 3 then 1.0 else 0.0 end) as ok
               from public.card_reviews r join public.cards c on c.id = r.card_id
               where c.student_id = %s and r.reviewed_at > now() - interval '14 days'""",
            (sid,),
        ).fetchone()
        open_mistakes = conn.execute(
            """select said, correct, type, created_at::date as day from public.mistakes
               where student_id = %s and status in ('approved', 'auto') and resolved_at is null
               order by created_at desc limit 6""",
            (sid,),
        ).fetchall()
        missing = []
        if not prep_done:
            missing.append("prep")
        if not any(s["status"] == "finished" for s in sessions):
            missing.append("practice")
        if not acc["n"]:
            missing.append("review")
        summaries = [
            {
                k: v
                for k, v in (s["summary"] or {}).items()
                if k in ("used_expressions", "struggled_expressions", "mistakes")
            }
            for s in sessions
            if s["summary"]
        ]
        blocks.append(
            p.mask(
                dumps(
                    {
                        "label": p.label_for_id[str(sid)],
                        "prep": {
                            "done": prep_done,
                            "quiz_score": prep and prep["quiz_score"],
                            "already_known": prep and prep["known_positions"],
                            "missed": prep and prep["missed_positions"],
                        },
                        "practice_summaries": summaries,
                        "review_last_14_days": {
                            "reviews": acc["n"],
                            "accuracy": float(acc["ok"]) if acc["ok"] is not None else None,
                        },
                        "unresolved_mistakes": [dict(x) for x in open_mistakes],
                        "not_done": missing,
                    }
                )
            )
        )
    return f"{_what(lesson)}:\n{expressions_block(exprs)}\n\nStudents:\n" + "\n".join(blocks)


@job("brief.generate")
def generate_brief(ctx: Context, payload: dict) -> None:
    lesson_id = payload["lesson_id"]
    with transaction(ctx.db) as conn:
        lesson = _lesson(conn, lesson_id)
        members = _members(conn, lesson)
        if not members:
            return
        p = Pseudonymizer({str(m["student_id"]): m["display_name"] for m in members})
        user = gather_brief_input(conn, lesson, members, p)
    prompt = load_prompt("brief.generate", prompts_dir=ctx.settings.prompts_dir)
    result = ctx.ai.run(job_type="brief.generate", prompt=prompt, user=user, related_id=lesson_id)
    content = result.data
    for st in content["students"]:
        st["student_id"] = p.id_for_label.get(st["label"])
    # Names are restored for display; the stored labels let analysis find each student's entry.
    content = p.unmask_obj(
        {
            **content,
            "students": [{**s, "name": p.name_for_label.get(s["label"], s["label"])} for s in content["students"]],
        }
    )
    with transaction(ctx.db) as conn:
        conn.execute(
            """insert into public.lesson_briefs (lesson_id, content) values (%s, %s)
               on conflict (lesson_id) do update set content = excluded.content, generated_at = now()""",
            (lesson_id, Jsonb(content)),
        )
        teacher = lesson["teacher_id"] or lesson["group_teacher_id"]
        if teacher:
            notify(conn, teacher, "brief_ready", {"lesson_id": lesson_id, "group": lesson["group_name"]})


# --------------------------------------------------------------------------------------------
@job("lesson.analyze")
def analyze_lesson(ctx: Context, payload: dict) -> None:
    lesson_id = payload["lesson_id"]
    with transaction(ctx.db) as conn:
        lesson = _lesson(conn, lesson_id)
        recs = conn.execute(
            """select r.*, t.text, t.segments from public.recordings r
               join public.transcripts t on t.recording_id = r.id where r.lesson_id = %s""",
            (lesson_id,),
        ).fetchall()
        exprs = _expressions(conn, lesson)
        brief = conn.execute("select content from public.lesson_briefs where lesson_id = %s", (lesson_id,)).fetchone()
        members = _members(conn, lesson)
        already = conn.execute(
            "select count(*) as n from public.mistakes where source = 'lesson' and source_id = %s", (lesson_id,)
        ).fetchone()["n"]
    if already:
        return  # analysis already saved (a retry after a later step failed)
    p = Pseudonymizer({str(m["student_id"]): m["display_name"] for m in members})
    brief_by_student = {s.get("student_id"): s for s in (brief["content"]["students"] if brief else [])}
    prompt = load_prompt("lesson.analyze", prompts_dir=ctx.settings.prompts_dir)

    results = {}
    for r in recs:
        sid = r["student_id"]
        if sid is None or not r["text"].strip():
            continue
        lines = "\n".join(f"[{s['start_ms']}] {p.mask(s['text'])}" for s in r["segments"]) or p.mask(r["text"])
        b = brief_by_student.get(str(sid))
        user = (
            f"{_what(lesson)}:\n{expressions_block(exprs)}\n\n"
            f"Teacher's brief for this learner: {p.mask(dumps(b)) if b else 'none'}\n\n"
            f"Transcript of the learner's microphone:\n{lines}"
        )
        res = ctx.ai.run(job_type="lesson.analyze", prompt=prompt, user=user, student_id=str(sid), related_id=lesson_id)
        results[str(sid)] = p.unmask_obj(res.data)

    total_ms = sum(r["duration_ms"] or 0 for r in recs)
    student_ms = sum(r["duration_ms"] or 0 for r in recs if r["student_id"])
    per_student, uses_all, followed, planned = {}, {}, 0, 0
    with transaction(ctx.db) as conn:
        for sid, data in results.items():
            mistakes = data["mistakes"][:8]
            insert_mistakes(
                conn,
                student_id=sid,
                source="lesson",
                source_id=lesson_id,
                set_id=lesson["set_id"],
                items=mistakes,
                status="pending",
                asr_flag=True,
            )
            uses = data["expression_uses"]
            uses_all[sid] = uses
            talk = sum(r["duration_ms"] or 0 for r in recs if str(r["student_id"]) == sid)
            per_student[sid] = {"talk_ms": talk, "mistakes": len(mistakes)}
            conn.execute(
                """insert into public.lesson_attendance (lesson_id, student_id, attended, good_moments)
                   values (%s, %s, true, %s)
                   on conflict (lesson_id, student_id) do update
                     set attended = true, good_moments = excluded.good_moments""",
                (lesson_id, sid, Jsonb(data["good_moments"][:2])),
            )
            _record_uses(conn, sid, exprs, [u["position"] for u in uses if u["correct"]])
            b = brief_by_student.get(sid)
            if b:
                targets = {s["expression"] for s in b.get("struggled", [])}
                used = {
                    exprs[u["position"] - 1]["expression"]
                    for u in uses
                    if 1 <= u["position"] <= len(exprs) and u["count"] > 0
                }
                planned += len(targets)
                followed += len(targets & used)
        conn.execute(
            """insert into public.lesson_quality (lesson_id, student_talk_ratio, per_student, expression_uses,
                 brief_followthrough) values (%s, %s, %s, %s, %s)
               on conflict (lesson_id) do update set student_talk_ratio = excluded.student_talk_ratio,
                 per_student = excluded.per_student, expression_uses = excluded.expression_uses,
                 brief_followthrough = excluded.brief_followthrough, computed_at = now()""",
            (
                lesson_id,
                (student_ms / total_ms) if total_ms else None,
                Jsonb(per_student),
                Jsonb(uses_all),
                (followed / planned) if planned else None,
            ),
        )
        conn.execute("update public.lessons set status = 'awaiting_approval' where id = %s", (lesson_id,))
        teacher = lesson["teacher_id"] or lesson["group_teacher_id"]
        if teacher:
            notify(conn, teacher, "approval_needed", {"lesson_id": lesson_id, "group": lesson["group_name"]})


# --------------------------------------------------------------------------------------------
@job("lesson.cards")
def make_cards(ctx: Context, payload: dict) -> None:
    lesson_id = payload["lesson_id"]
    with transaction(ctx.db) as conn:
        lesson = _lesson(conn, lesson_id)
        if lesson["status"] != "approved":
            raise PermanentError("lesson is not approved yet")
        exprs = _expressions(conn, lesson)
        attendees = [
            r["student_id"]
            for r in conn.execute(
                "select student_id from public.lesson_attendance where lesson_id = %s and attended", (lesson_id,)
            )
        ]
        if not attendees:
            attendees = [m["student_id"] for m in _members(conn, lesson)]
        mistakes = conn.execute(
            """select * from public.mistakes where source = 'lesson' and source_id = %s and status = 'approved'
               order by created_at""",
            (lesson_id,),
        ).fetchall()
    by_student: dict[str, list[dict]] = {}
    for m in mistakes:
        by_student.setdefault(str(m["student_id"]), []).append(m)
    prompt = load_prompt("lesson.cards", prompts_dir=ctx.settings.prompts_dir)
    tomorrow = (lesson["starts_at"] + timedelta(days=1)).date()

    for sid in map(str, attendees):
        own = by_student.get(sid, [])
        with transaction(ctx.db) as conn:
            # Expression cards: one per expression, created once per student and set (a Live's sets have
            # theirs from practice already).
            for e in exprs if lesson["set_id"] else []:
                conn.execute(
                    """insert into public.cards (student_id, kind, set_id, expression_position, front, back, due_at)
                       values (%s, 'expression', %s, %s, %s, %s, %s) on conflict do nothing""",
                    (
                        sid,
                        lesson["set_id"],
                        e["set_position"],
                        e["meaning_en"],
                        f"{e['expression']}（{e['reading']}）\n{e['example_ja']}",
                        tomorrow,
                    ),
                )
            done = conn.execute(
                """select 1 from public.drills where student_id = %s
                   and (lesson_id = %s or (%s::uuid is not null and set_id = %s)) limit 1""",
                (sid, lesson_id, lesson["set_id"], lesson["set_id"]),
            ).fetchone()
        if done:
            continue
        listing = (
            "\n".join(f"{i}. said: {m['said']} | correct: {m['correct']} | {m['note_en']}" for i, m in enumerate(own))
            or "none"
        )
        user = f"{_what(lesson)}:\n{expressions_block(exprs)}\n\nApproved mistakes:\n{listing}"
        res = ctx.ai.run(job_type="lesson.cards", prompt=prompt, user=user, student_id=sid, related_id=lesson_id)
        data = res.data
        with transaction(ctx.db) as conn:
            for c in data["mistake_cards"]:
                i = c["mistake_index"]
                if 0 <= i < len(own):
                    conn.execute(
                        """insert into public.cards
                             (student_id, kind, set_id, mistake_id, front, back, due_at, lesson_id)
                           values (%s, 'mistake', %s, %s, %s, %s, %s, %s) on conflict do nothing""",
                        (sid, lesson["set_id"], own[i]["id"], c["front"], c["back"], tomorrow, lesson_id),
                    )
            conn.execute(
                "insert into public.drills (student_id, set_id, lesson_id, kind, items, available_from) "
                "values (%s, %s, %s, 'fix', %s, %s)",
                (sid, lesson["set_id"], lesson_id, Jsonb(data["fix_items"][:3]), tomorrow),
            )
            conn.execute(
                "insert into public.drills (student_id, set_id, lesson_id, kind, items, available_from) "
                "values (%s, %s, %s, 'cloze', %s, %s)",
                (sid, lesson["set_id"], lesson_id, Jsonb(data["cloze_items"][:3]), tomorrow),
            )
            notify(conn, sid, "review_ready", {"lesson_id": lesson_id}, email=False)
