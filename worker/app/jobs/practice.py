"""practice.summarize and diary.correct."""

from __future__ import annotations

from ..db import Jsonb, transaction
from ..prompts import load_prompt
from ..pseudonym import Pseudonymizer
from ..runtime import Context, job
from .common import LEVEL_LABEL, expressions_block, require
from .mastery import update_mastery, update_patterns


def _student_name(conn, student_id) -> str:
    row = conn.execute("select display_name from public.profiles where id = %s", (student_id,)).fetchone()
    return row["display_name"] if row else ""


def record_correct_uses(conn, student_id, set_id, positions: list[int]) -> None:
    """Counts correct uses of this set's expressions toward mastery (see report.weekly)."""
    if not positions:
        return
    conn.execute(
        """insert into public.student_items (student_id, item_type, item_id, correct_uses, last_used_at)
           select %s, 'expression', e.id, 1, now() from public.set_expressions e
           where e.set_id = %s and e.position = any(%s)
           on conflict (student_id, item_type, item_id) do update
             set correct_uses = public.student_items.correct_uses + 1, last_used_at = now(), updated_at = now()""",
        (student_id, set_id, positions),
    )


def insert_mistakes(
    conn, *, student_id, source: str, source_id, set_id, items: list[dict], status: str, asr_flag: bool = False
) -> list[str]:
    ids = []
    for m in items:
        row = conn.execute(
            """insert into public.mistakes (student_id, source, source_id, set_id, said, correct, type, note_en,
                 maybe_asr_error, status) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning id""",
            (
                student_id,
                source,
                source_id,
                set_id,
                m["said"],
                m["correct"],
                m["type"],
                m["note_en"],
                bool(m.get("maybe_asr_error")) if asr_flag else False,
                status,
            ),
        ).fetchone()
        ids.append(str(row["id"]))
    return ids


@job("practice.summarize")
def summarize(ctx: Context, payload: dict) -> None:
    session_id = payload["session_id"]
    with transaction(ctx.db) as conn:
        s = require(
            conn.execute("select * from public.practice_sessions where id = %s", (session_id,)).fetchone(),
            "practice session",
        )
        if s["summary"] is not None:
            return
        msgs = conn.execute(
            "select role, content from public.practice_messages where session_id = %s order by created_at",
            (session_id,),
        ).fetchall()
        exprs = conn.execute(
            "select * from public.set_expressions where set_id = %s order by position", (s["set_id"],)
        ).fetchall()
        practice = conn.execute("select practice from public.set_contents where set_id = %s", (s["set_id"],)).fetchone()
        name = _student_name(conn, s["student_id"])

    if not any(m["role"] == "user" for m in msgs):
        with transaction(ctx.db) as conn:
            conn.execute(
                "update public.practice_sessions set summary = %s where id = %s", (Jsonb({"empty": True}), session_id)
            )
        return

    p = Pseudonymizer({str(s["student_id"]): name})
    roleplays = (practice["practice"] if practice else {}).get("roleplays", [])
    checklist = sorted({pos for rp in roleplays for pos in rp.get("checklist_positions", [])})
    convo = "\n".join(f"{'LEARNER' if m['role'] == 'user' else 'AI'}: {p.mask(m['content'])}" for m in msgs)
    user = (
        f"This week's expressions:\n{expressions_block(exprs)}\n\n"
        f"Role-play checklist positions: {checklist}\n\nConversation:\n{convo}"
    )
    prompt = load_prompt("practice.summarize", prompts_dir=ctx.settings.prompts_dir)
    result = ctx.ai.run(
        job_type="practice.summarize", prompt=prompt, user=user, student_id=str(s["student_id"]), related_id=session_id
    )
    summary = p.unmask_obj(result.data)
    summary["mistakes"] = summary["mistakes"][:5]
    summary["more_natural"] = summary["more_natural"][:2]

    with transaction(ctx.db) as conn:
        ids = insert_mistakes(
            conn,
            student_id=s["student_id"],
            source="practice",
            source_id=session_id,
            set_id=s["set_id"],
            items=summary["mistakes"],
            status="auto",
        )
        summary["mistake_ids"] = ids
        conn.execute(
            "update public.practice_sessions set summary = %s, prompt_version = coalesce(prompt_version, %s),"
            " status = case when status = 'active' then 'finished'::practice_status else status end,"
            " finished_at = coalesce(finished_at, now()) where id = %s",
            (Jsonb(summary), prompt.version, session_id),
        )
        record_correct_uses(conn, s["student_id"], s["set_id"], [n for n in summary["used_expressions"] if 1 <= n <= 8])
        make_review_cards(conn, s["student_id"], s["set_id"], exprs, summary["mistakes"], ids)
        update_mastery(conn, s["student_id"])
        update_patterns(conn, s["student_id"])


def make_review_cards(conn, student_id, set_id, exprs: list[dict], mistakes: list[dict], mistake_ids: list) -> None:
    """After practice the set's review opens: a card per expression and one per mistake the AI corrected."""
    for e in exprs:
        conn.execute(
            """insert into public.cards (student_id, kind, set_id, expression_position, front, back, due_at)
               values (%s, 'expression', %s, %s, %s, %s, now()) on conflict do nothing""",
            (
                student_id,
                set_id,
                e["position"],
                e["meaning_en"],
                f"{e['expression']}（{e['reading']}）\n{e['example_ja']}",
            ),
        )
    for m, mid in zip(mistakes, mistake_ids, strict=False):
        conn.execute(
            """insert into public.cards (student_id, kind, set_id, mistake_id, front, back, due_at)
               values (%s, 'mistake', %s, %s, %s, %s, now()) on conflict do nothing""",
            (student_id, set_id, mid, m["said"], m["correct"]),
        )


@job("diary.correct")
def correct_diary(ctx: Context, payload: dict) -> None:
    entry_id = payload["entry_id"]
    with transaction(ctx.db) as conn:
        e = require(
            conn.execute("select * from public.diary_entries where id = %s", (entry_id,)).fetchone(), "diary entry"
        )
        if e["correction"] is not None:
            return
        st = conn.execute("select level from public.students where id = %s", (e["student_id"],)).fetchone()
        exprs = []
        if e["set_id"]:
            exprs = conn.execute(
                "select * from public.set_expressions where set_id = %s order by position", (e["set_id"],)
            ).fetchall()
        name = _student_name(conn, e["student_id"])
    p = Pseudonymizer({str(e["student_id"]): name})
    level = (st or {}).get("level") or "n4"
    user = (
        f"Level: {LEVEL_LABEL[level]}\nThis week's expressions:\n{expressions_block(exprs) or 'none'}\n\n"
        f"Diary:\n{p.mask(e['text'])}"
    )
    prompt = load_prompt("diary.correct", prompts_dir=ctx.settings.prompts_dir)
    result = ctx.ai.run(
        job_type="diary.correct", prompt=prompt, user=user, student_id=str(e["student_id"]), related_id=entry_id
    )
    correction = p.unmask_obj(result.data)
    with transaction(ctx.db) as conn:
        conn.execute("update public.diary_entries set correction = %s where id = %s", (Jsonb(correction), entry_id))
        insert_mistakes(
            conn,
            student_id=e["student_id"],
            source="diary",
            source_id=entry_id,
            set_id=e["set_id"],
            items=correction["corrections"],
            status="auto",
        )
