"""Operations jobs: notify.send, retention.purge, data.export, data.delete."""

from __future__ import annotations

import html
import json
from urllib.parse import quote

from ..db import Jsonb, transaction
from ..runtime import Context, job
from .common import require

SUBJECTS = {
    "brief_ready": "今日の注意点ができました",
    "approval_needed": "レッスンの承認をお願いします",
    "weekly_report": "Your weekly Japanese report",
    "review_ready": "New review cards are ready",
    "export_ready": "Your data export is ready",
    "set_published": "This week's set is ready",
    "substitution_requested": "代講をお願いできる講師を探しています",
    "substitution_accepted": "依頼した授業の代講が決まりました",
    "substitution_assigned": "代講の担当になりました",
}
LINKS = {
    "brief_ready": "/teach/lessons/{lesson_id}",
    "approval_needed": "/teach/lessons/{lesson_id}",
    "weekly_report": "/progress",
    "review_ready": "/review",
    "export_ready": "/account",
    "substitution_requested": "/teach",
    "substitution_accepted": "/teach",
    "substitution_assigned": "/teach/lessons/{lesson_id}",
}


def render_email(kind: str, payload: dict, app_url: str) -> tuple[str, str]:
    subject = SUBJECTS.get(kind, "Notification")
    try:
        link = LINKS.get(kind, "/").format(**{k: quote(str(v)) for k, v in payload.items()})
    except KeyError:
        link = "/"
    body = f'<p>{html.escape(subject)}</p><p><a href="{html.escape(app_url.rstrip("/") + link)}">Open</a></p>'
    return subject, body


@job("notify.send")
def send_notification(ctx: Context, payload: dict) -> None:
    nid = payload["notification_id"]
    with transaction(ctx.db) as conn:
        n = require(conn.execute("select * from public.notifications where id = %s", (nid,)).fetchone(), "notification")
        if n["sent_at"]:
            return
        user = conn.execute("select email from auth.users where id = %s", (n["user_id"],)).fetchone()
    if not user or not user["email"]:
        return
    subject, body = render_email(n["kind"], n["payload"] or {}, ctx.settings.app_url)
    ctx.mailer.send(user["email"], subject, body)
    with transaction(ctx.db) as conn:
        conn.execute("update public.notifications set sent_at = now() where id = %s", (nid,))


@job("retention.purge")
def purge(ctx: Context, payload: dict) -> None:
    with transaction(ctx.db) as conn:
        recs = conn.execute("select id, storage_path from public.recordings where delete_after < now()").fetchall()
        audio = conn.execute(
            """select id, audio_path from public.practice_messages
               where audio_path is not null and created_at < now() - interval '30 days'"""
        ).fetchall()
    if recs:
        ctx.storage.delete("recordings", [r["storage_path"] for r in recs])
    if audio:
        ctx.storage.delete("practice-audio", [a["audio_path"] for a in audio])
    with transaction(ctx.db) as conn:
        if recs:
            conn.execute("delete from public.recordings where id = any(%s)", ([r["id"] for r in recs],))
        if audio:
            conn.execute(
                "update public.practice_messages set audio_path = null where id = any(%s)", ([a["id"] for a in audio],)
            )
        conn.execute(
            "insert into public.audit_log (action, details) values ('retention.purge', %s)",
            (Jsonb({"recordings": len(recs), "practice_audio": len(audio)}),),
        )


EXPORT_TABLES = {
    "profiles": "id",
    "students": "id",
    "placement_tests": "student_id",
    "prep_progress": "student_id",
    "practice_sessions": "student_id",
    "mistakes": "student_id",
    "cards": "student_id",
    "drills": "student_id",
    "diary_entries": "student_id",
    "student_items": "student_id",
    "weekly_reports": "student_id",
    "lesson_feedback": "student_id",
    "lesson_attendance": "student_id",
    "subscriptions": "student_id",
    "notifications": "user_id",
}


@job("data.export")
def export_data(ctx: Context, payload: dict) -> None:
    rid = payload["request_id"]
    with transaction(ctx.db) as conn:
        req = require(conn.execute("select * from public.data_requests where id = %s", (rid,)).fetchone(), "request")
        uid = req["user_id"]
        conn.execute("update public.data_requests set status = 'processing' where id = %s", (rid,))
        out = {}
        for table, col in EXPORT_TABLES.items():
            out[table] = conn.execute(f"select * from public.{table} where {col} = %s", (uid,)).fetchall()
        out["practice_messages"] = conn.execute(
            """select m.* from public.practice_messages m join public.practice_sessions s on s.id = m.session_id
               where s.student_id = %s order by m.created_at""",
            (uid,),
        ).fetchall()
    path = f"{uid}/{rid}.json"
    ctx.storage.upload(
        "exports", path, json.dumps(out, ensure_ascii=False, default=str, indent=1).encode(), "application/json"
    )
    with transaction(ctx.db) as conn:
        conn.execute(
            "update public.data_requests set status = 'done', result_path = %s, completed_at = now() where id = %s",
            (path, rid),
        )
        conn.execute(
            "insert into public.notifications (user_id, kind, channel, payload) values (%s, 'export_ready', "
            "'email', %s)",
            (uid, Jsonb({"request_id": str(rid)})),
        )


@job("data.delete")
def delete_data(ctx: Context, payload: dict) -> None:
    rid = payload["request_id"]
    with transaction(ctx.db) as conn:
        req = require(conn.execute("select * from public.data_requests where id = %s", (rid,)).fetchone(), "request")
        uid = req["user_id"]
        recs = conn.execute("select storage_path from public.recordings where student_id = %s", (uid,)).fetchall()
        audio = conn.execute(
            """select m.audio_path from public.practice_messages m
               join public.practice_sessions s on s.id = m.session_id
               where s.student_id = %s and m.audio_path is not null""",
            (uid,),
        ).fetchall()
    ctx.storage.delete("recordings", [r["storage_path"] for r in recs])
    ctx.storage.delete("practice-audio", [a["audio_path"] for a in audio])
    with transaction(ctx.db) as conn:
        conn.execute("delete from public.recordings where student_id = %s", (uid,))
        conn.execute(
            "insert into public.audit_log (action, target_type, target_id) values ('data.delete', 'user', %s)", (uid,)
        )
        # Deleting the auth user cascades to the profile and every learning record.
        # The data request row goes with it; the audit log keeps the fact that it was done.
        conn.execute("delete from auth.users where id = %s", (uid,))
