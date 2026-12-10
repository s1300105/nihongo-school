"""What a student has learned and where they keep slipping: run after each practice summary."""

from __future__ import annotations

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
