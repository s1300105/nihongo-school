"""Prep sheet PDF: HTML with <ruby> furigana, printed by Chromium through Playwright."""

from __future__ import annotations

import html
import os

CSS = """
@page { size: A4; margin: 16mm 14mm; }
body { font-family: "Noto Sans JP", "Noto Sans CJK JP", sans-serif; font-size: 11pt; line-height: 1.9; color: #222; }
h1 { font-size: 17pt; margin: 0 0 4pt; } h2 { font-size: 12.5pt; border-bottom: 1px solid #ccc; margin-top: 16pt; }
.meta { color: #666; font-size: 9pt; } rt { font-size: 0.55em; color: #555; }
table { border-collapse: collapse; width: 100%; font-size: 10pt; }
td, th { border: 1px solid #ddd; padding: 3pt 5pt; vertical-align: top; text-align: left; }
.en { color: #555; font-size: 9.5pt; } .speaker { font-weight: bold; width: 4.5em; }
.answers { page-break-before: always; }
"""


def esc(value) -> str:
    return html.escape(str(value or ""))


def prep_html(s: dict, c: dict, exprs: list[dict], g: dict | None) -> str:
    body = c["body"]
    parts = [
        f"<h1>{esc(s['title'])}</h1>",
        f"<div class='meta'>{esc(s['code'])} · {esc(s['level'])} · {esc(s['material_type'])}</div>",
        f"<h2>Introduction</h2><p>{esc(c.get('intro_en')).replace(chr(10), '<br>')}</p>",
    ]
    if s["material_type"] == "dialogue" and body.get("culture_en"):
        parts.append(f"<h2>Culture point</h2><p>{esc(body['culture_en'])}</p>")
    title = "Dialogue" if s["material_type"] == "dialogue" else "Article"
    if c.get("body_furigana_html"):
        # Produced by the worker from escaped text (app/japanese.py), so it is safe to embed.
        text = c["body_furigana_html"]
        if s["material_type"] == "dialogue":
            lines = text.split("\n")
            rows = "".join(
                f"<tr><td class='speaker'>{esc(ln.get('name') or ln['speaker'])}</td><td>{h}</td></tr>"
                for ln, h in zip(body["lines"], lines, strict=False)
            )
            text = f"<table>{rows}</table>"
    elif s["material_type"] == "dialogue":
        text = (
            "<table>"
            + "".join(
                f"<tr><td class='speaker'>{esc(ln.get('name') or ln['speaker'])}</td><td>{esc(ln['ja'])}</td></tr>"
                for ln in body["lines"]
            )
            + "</table>"
        )
    else:
        text = "".join(f"<p>{esc(p)}</p>" for p in body["paragraphs"])
    parts.append(f"<h2>{title}</h2>{text}")
    if s["material_type"] == "news" and body.get("source_line"):
        parts.append(f"<p class='meta'>{esc(body['source_line'])}</p>")
    rows = "".join(
        f"<tr><td>{e['position']}</td><td>{esc(e['expression'])}<br><span class='en'>{esc(e['reading'])}</span></td>"
        f"<td>{esc(e['meaning_en'])}</td>"
        f"<td>{esc(e['example_ja'])}<br><span class='en'>{esc(e['example_en'])}</span></td></tr>"
        for e in exprs
    )
    parts.append(
        f"<h2>This week's expressions</h2><table><tr><th>#</th><th>Expression</th><th>Meaning</th>"
        f"<th>Example</th></tr>{rows}</table>"
    )
    if g:
        ex = "".join(f"<li>{esc(x['ja'])} <span class='en'>{esc(x['en'])}</span></li>" for x in g["examples"])
        parts.append(f"<h2>Grammar: {esc(g['pattern'])}</h2><p>{esc(g['explanation_en'])}</p><ul>{ex}</ul>")
    if s["material_type"] == "dialogue" and body.get("style_switch"):
        sw = "".join(
            f"<tr><td>{esc(x['original_ja'])}</td><td>{esc(x['switched_ja'])}</td>"
            f"<td class='en'>{esc(x['note_en'])}</td></tr>"
            for x in body["style_switch"]
        )
        parts.append(f"<h2>Style switch</h2><table>{sw}</table>")
    if s["material_type"] == "news" and body.get("news_words"):
        nw = "".join(
            f"<tr><td>{esc(w['word'])}</td><td>{esc(w['reading'])}</td><td>{esc(w['gloss_en'])}</td></tr>"
            for w in body["news_words"]
        )
        parts.append(f"<h2>News words</h2><table>{nw}</table>")
    qs = "".join(f"<li>{esc(q['question_ja'])}</li>" for q in c.get("comprehension", []))
    parts.append(f"<h2>Check your understanding</h2><ol>{qs}</ol>")
    ans = "".join(f"<li>{esc(q['answer_ja'])}</li>" for q in c.get("comprehension", []))
    parts.append(
        f"<div class='answers'><h2>Translation</h2><p>{esc(c.get('translation_en')).replace(chr(10), '<br>')}</p>"
        f"<h2>Answers</h2><ol>{ans}</ol></div>"
    )
    return (
        f"<!DOCTYPE html><html lang='ja'><head><meta charset='utf-8'><style>{CSS}</style></head>"
        f"<body>{''.join(parts)}</body></html>"
    )


def render(document: str) -> bytes:
    from playwright.sync_api import sync_playwright

    # CHROMIUM_PATH points at a Chromium binary when Playwright's own browser is not installed.
    executable = os.environ.get("CHROMIUM_PATH") or None
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=executable)
        try:
            page = browser.new_page()
            page.set_content(document, wait_until="load")
            return page.pdf(format="A4", print_background=True)
        finally:
            browser.close()
