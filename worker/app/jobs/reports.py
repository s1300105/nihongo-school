"""report.weekly (mastery rules + short AI text) and payouts.calculate."""

from __future__ import annotations

from datetime import date, timedelta

from ..db import Jsonb, transaction
from ..prompts import load_prompt
from ..runtime import Context, job
from .common import dumps, require
from .lessons import notify

STABILITY_DAYS = 21
PATTERN_WINDOW_DAYS = 21
PATTERN_MIN = 3
PATTERN_LABELS = {
    "particle": "Particles",
    "conjugation": "Verb forms",
    "vocabulary": "Word choice",
    "word_order": "Word order",
    "unnatural": "Natural phrasing",
    "other": "Other",
}


def update_mastery(conn, student_id) -> list[dict]:
    """Rule from docs/学習の中身.md 5-5: acquired = card stability >= 21 days AND at least one correct use.
    Returns expressions that became acquired now."""
    newly = conn.execute(
        """with candidates as (
             select si.item_id, e.expression, e.meaning_en
             from public.student_items si
             join public.set_expressions e on e.id = si.item_id
             join public.cards c on c.student_id = si.student_id and c.kind = 'expression'
                                and c.set_id = e.set_id and c.expression_position = e.position
             where si.student_id = %s and si.item_type = 'expression' and si.status = 'learning'
               and si.correct_uses >= 1 and coalesce((c.fsrs ->> 'stability')::numeric, 0) >= %s)
           update public.student_items si set status = 'acquired', updated_at = now()
           from candidates where si.student_id = %s and si.item_type = 'expression' and si.item_id = candidates.item_id
           returning candidates.expression, candidates.meaning_en""",
        (student_id, STABILITY_DAYS, student_id),
    ).fetchall()
    # Back to learning after a new mistake on an acquired expression (matched by text).
    conn.execute(
        """update public.student_items si set status = 'learning', updated_at = now()
           from public.set_expressions e
           where si.student_id = %s and si.item_type = 'expression' and si.item_id = e.id and si.status = 'acquired'
             and exists (select 1 from public.mistakes m where m.student_id = si.student_id
                         and m.status in ('approved', 'auto') and m.created_at > si.updated_at
                         and m.correct like '%%' || replace(e.expression, '〜', '') || '%%')""",
        (student_id,),
    )
    return [dict(r) for r in newly]


def update_patterns(conn, student_id) -> dict | None:
    rows = conn.execute(
        """select type, count(*) as n, min(created_at) as first_seen, max(created_at) as last_seen
           from public.mistakes where student_id = %s and status in ('approved', 'auto')
             and created_at > now() - make_interval(days => %s)
           group by type having count(*) >= %s order by count(*) desc""",
        (student_id, PATTERN_WINDOW_DAYS, PATTERN_MIN),
    ).fetchall()
    for r in rows:
        conn.execute(
            """insert into public.mistake_patterns (student_id, mistake_type, label, occurrences, first_seen, last_seen)
               values (%s, %s, %s, %s, %s, %s)
               on conflict (student_id, label) do update set occurrences = excluded.occurrences,
                 last_seen = excluded.last_seen""",
            (student_id, r["type"], PATTERN_LABELS[r["type"]], r["n"], r["first_seen"], r["last_seen"]),
        )
    if not rows:
        return None
    top = rows[0]
    examples = conn.execute(
        """select said, correct from public.mistakes where student_id = %s and type = %s
           and status in ('approved', 'auto') order by created_at desc limit 3""",
        (student_id, top["type"]),
    ).fetchall()
    return {"label": PATTERN_LABELS[top["type"]], "count": top["n"], "examples": [dict(e) for e in examples]}


def week_facts(conn, student_id, week_start: date) -> dict:
    week_end = week_start + timedelta(days=7)
    st = require(conn.execute("select level from public.students where id = %s", (student_id,)).fetchone(), "student")
    sched = (
        conn.execute(
            "select set_id from public.set_schedule where level = %s and week_start = %s", (st["level"], week_start)
        ).fetchone()
        if st["level"]
        else None
    )
    set_id = sched["set_id"] if sched else None
    prep = (
        conn.execute(
            "select completed_at from public.prep_progress where student_id = %s and set_id = %s", (student_id, set_id)
        ).fetchone()
        if set_id
        else None
    )
    practice = conn.execute(
        """select count(*) as n from public.practice_sessions where student_id = %s and status = 'finished'
           and started_at >= %s and started_at < %s""",
        (student_id, week_start, week_end),
    ).fetchone()["n"]
    lesson = conn.execute(
        """select a.attended, a.teacher_comment from public.lesson_attendance a
           join public.lessons l on l.id = a.lesson_id
           where a.student_id = %s and l.starts_at >= %s and l.starts_at < %s order by l.starts_at desc limit 1""",
        (student_id, week_start, week_end),
    ).fetchone()
    reviews = conn.execute(
        """select count(*) as n, count(distinct r.reviewed_at::date) as days from public.card_reviews r
           join public.cards c on c.id = r.card_id
           where c.student_id = %s and r.reviewed_at >= %s and r.reviewed_at < %s""",
        (student_id, week_start, week_end),
    ).fetchone()
    return {
        "steps": {
            "prep": bool(prep and prep["completed_at"]),
            "practice_sessions": practice,
            "lesson_attended": bool(lesson and lesson["attended"]),
            "review_cards": reviews["n"],
            "review_days": reviews["days"],
        },
        "teacher_comment": lesson["teacher_comment"] if lesson else None,
    }


@job("report.weekly")
def weekly_report(ctx: Context, payload: dict) -> None:
    student_id = payload["student_id"]
    week_start = date.fromisoformat(payload["week_start"])
    with transaction(ctx.db) as conn:
        if conn.execute(
            "select 1 from public.weekly_reports where student_id = %s and week_start = %s", (student_id, week_start)
        ).fetchone():
            return
        facts = week_facts(conn, student_id, week_start)
        acquired = update_mastery(conn, student_id)
        pattern = update_patterns(conn, student_id)
        totals = conn.execute(
            """select count(*) filter (where status = 'acquired') as acquired,
                      count(*) filter (where status = 'learning') as learning
               from public.student_items where student_id = %s and item_type = 'expression'""",
            (student_id,),
        ).fetchone()
    data = {**facts, "acquired_this_week": acquired, "totals": dict(totals), "recurring_pattern": pattern}
    prompt = load_prompt("report.weekly", prompts_dir=ctx.settings.prompts_dir)
    # Only numbers and Japanese snippets go to the AI; no names or teacher comments.
    ai_input = {k: v for k, v in data.items() if k != "teacher_comment"}
    result = ctx.ai.run(job_type="report.weekly", prompt=prompt, user=dumps(ai_input), student_id=student_id)
    content = {**data, "text": result.data}
    with transaction(ctx.db) as conn:
        conn.execute(
            """insert into public.weekly_reports (student_id, week_start, content, teacher_comment)
               values (%s, %s, %s, %s) on conflict (student_id, week_start) do nothing""",
            (student_id, week_start, Jsonb(content), facts["teacher_comment"]),
        )
        notify(conn, student_id, "weekly_report", {"week_start": week_start.isoformat()})


@job("payouts.calculate")
def calculate_payouts(ctx: Context, payload: dict) -> None:
    month = date.fromisoformat(payload["month"])
    next_month = (month.replace(day=28) + timedelta(days=4)).replace(day=1)
    with transaction(ctx.db) as conn:
        conn.execute(
            """insert into public.teacher_payouts (teacher_id, month, lessons_count, amount_jpy)
               select t.id, %s, count(l.id), count(l.id) * t.rate_group_jpy
               from public.lessons l join public.teachers t on t.id = l.teacher_id
               where l.starts_at >= %s and l.starts_at < %s
                 and l.status in ('held', 'processing', 'awaiting_approval', 'approved')
               group by t.id, t.rate_group_jpy
               on conflict (teacher_id, month) do update set lessons_count = excluded.lessons_count,
                 amount_jpy = excluded.amount_jpy
               where public.teacher_payouts.status = 'calculated'""",
            (month, month, next_month),
        )
