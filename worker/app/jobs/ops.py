"""Operations jobs: notify.send, data.export, data.delete."""

from __future__ import annotations

import html
import json
from urllib.parse import quote

from ..db import Jsonb, transaction
from ..runtime import Context, job
from .common import require

SUBJECTS = {
    "export_ready": "Your data export is ready",
}
LINKS = {
    "export_ready": "/account",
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


EXPORT_TABLES = {
    "profiles": "id",
    "students": "id",
    "placement_tests": "student_id",
    "place_runs": "student_id",
    "item_exposures": "student_id",
    "item_memory": "student_id",
    "sentence_exposures": "student_id",
    "memory_reviews": "student_id",
    "speed_rounds": "student_id",
    "xp_events": "student_id",
    "coin_events": "student_id",
    "student_achievements": "student_id",
    "saved_words": "student_id",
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
        conn.execute(
            "insert into public.audit_log (action, target_type, target_id) values ('data.delete', 'user', %s)", (uid,)
        )
        # Deleting the auth user cascades to the profile and every learning record.
        # The data request row goes with it; the audit log keeps the fact that it was done.
        conn.execute("delete from auth.users where id = %s", (uid,))
