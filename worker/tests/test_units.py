"""Unit tests that need no database."""

from __future__ import annotations

from app.config import Settings


def test_email_links_point_to_real_routes():
    from app.jobs.ops import render_email

    subject, body = render_email("export_ready", {}, "https://school.example/")
    assert subject == "Your data export is ready"
    assert 'href="https://school.example/account"' in body


def test_settings_default_to_local_app():
    assert Settings().app_url == "http://localhost:3000"
