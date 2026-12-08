"""Material jobs: set.generate, set.level_check, set.tts, set.render_pdf, set.publish, set.review_pack."""

from __future__ import annotations

from ..db import Jsonb, transaction
from ..japanese import KANJI, LEVEL_MIN_JLPT, furigana_html, level_check
from ..prompts import load_prompt
from ..runtime import Context, PermanentError, enqueue, job
from ..speech import VOICE_A, VOICE_B, Utterance
from .common import LEVEL_LABEL, body_sentences, dumps, require


def _set_row(conn, set_id: str):
    return require(conn.execute("select * from public.sets where id = %s", (set_id,)).fetchone(), "set")


def _taught_expressions(conn, level: str, exclude_set: str) -> list[str]:
    rows = conn.execute(
        """select distinct e.expression from public.set_expressions e
           join public.sets s on s.id = e.set_id
           where s.level = %s and s.id <> %s and s.status in ('approved', 'published')""",
        (level, exclude_set),
    ).fetchall()
    return [r["expression"] for r in rows]


def build_generate_message(s: dict, taught: list[str]) -> str:
    i = s["inputs"] or {}
    lines = [f"Level: {LEVEL_LABEL[s['level']]}", f"Working title: {s['title']}"]
    if s["material_type"] == "dialogue":
        chars = i.get("characters", {})
        lines += [
            f"Category: {i.get('category', '')}",
            f"Scene: {i.get('scene', '')}",
            f"Characters: A (main character): {chars.get('a', '')} / B: {chars.get('b', '')}",
            f"Relationship and speech style: {i.get('relationship', '')}, {i.get('style', 'polite')}",
            f"Variation for practice: {i.get('variation', '')}",
        ]
    elif s["material_type"] == "news":
        src, facts = i.get("source", {}), i.get("facts", {})
        lines += [
            f"Scene for practice: {i.get('scene', '')}",
            f"Source: {src.get('media', '')}, {src.get('date', '')}, {src.get('url', '')}",
            "Facts (use ONLY these):",
            *[
                f"- {k.capitalize()}: {facts.get(k, '')}"
                for k in ("when", "where", "who", "what", "numbers", "background")
            ],
        ]
    else:
        lines.append(f"Inputs: {dumps(i)}")
    unit = i.get("unit") or {}
    if unit.get("goal"):
        lines.append(f"Unit: {unit.get('title', '')}. Goal: {unit['goal']}")
        if unit.get("focus"):
            lines.append("Unit focus: " + ", ".join(unit["focus"]))
    lines.append("Expressions already taught (do not use as one of the 8): " + ("、".join(taught) or "none"))
    if i.get("notes"):
        lines.append(f"Notes from the editor: {i['notes']}")
    return "\n".join(lines)


def _find_vocab(conn, expression: str, reading: str):
    return conn.execute(
        "select id from public.vocab where lemma = %s or (surface = %s and reading = %s) limit 1",
        (expression, expression, reading),
    ).fetchone()


@job("set.generate")
def generate(ctx: Context, payload: dict) -> None:
    set_id = payload["set_id"]
    with transaction(ctx.db) as conn:
        s = _set_row(conn, set_id)
        if s["status"] != "draft":
            raise PermanentError("only draft sets can be generated")
        taught = _taught_expressions(conn, s["level"], set_id)
    prompt = load_prompt(f"set.generate.{s['material_type']}", prompts_dir=ctx.settings.prompts_dir)
    result = ctx.ai.run(
        job_type="set.generate", prompt=prompt, user=build_generate_message(s, taught), related_id=set_id
    )
    save_generated(ctx, s, result.data, prompt.version)


def save_generated(ctx: Context, s: dict, data: dict, prompt_version: str) -> None:
    set_id = s["id"]
    expressions = data["expressions"][:8]
    if len(expressions) != 8:
        raise PermanentError(f"expected 8 expressions, got {len(expressions)}")
    with transaction(ctx.db) as conn:
        conn.execute(
            """insert into public.set_contents (set_id, body, translation_en, intro_en, comprehension, practice,
                 lesson_guide, checks)
               values (%s, %s, %s, %s, %s, %s, %s, %s)
               on conflict (set_id) do update set body = excluded.body, translation_en = excluded.translation_en,
                 intro_en = excluded.intro_en, comprehension = excluded.comprehension,
                 practice = excluded.practice, lesson_guide = excluded.lesson_guide, checks = excluded.checks,
                 body_furigana_html = null""",
            (
                set_id,
                Jsonb(data["body"]),
                data["translation_en"],
                data["intro_en"],
                Jsonb(data["comprehension"]),
                Jsonb(data["practice"]),
                Jsonb(data["lesson_guide"]),
                Jsonb({"uncertain": data.get("uncertain", [])}),
            ),
        )
        conn.execute("delete from public.set_expressions where set_id = %s", (set_id,))
        for pos, e in enumerate(expressions, start=1):
            v = _find_vocab(conn, e["expression"], e["reading"])
            conn.execute(
                """insert into public.set_expressions (set_id, position, vocab_id, expression, reading, meaning_en,
                     example_ja, example_en) values (%s, %s, %s, %s, %s, %s, %s, %s)""",
                (
                    set_id,
                    pos,
                    v["id"] if v else None,
                    e["expression"],
                    e["reading"],
                    e["meaning_en"],
                    e["example_ja"],
                    e["example_en"],
                ),
            )
        g = data["grammar"]
        gid = conn.execute("select id from public.grammar where pattern = %s", (g["pattern"],)).fetchone()
        conn.execute(
            """insert into public.set_grammar (set_id, grammar_id, pattern, explanation_en, examples)
               values (%s, %s, %s, %s, %s)
               on conflict (set_id) do update set grammar_id = excluded.grammar_id, pattern = excluded.pattern,
                 explanation_en = excluded.explanation_en, examples = excluded.examples""",
            (set_id, gid["id"] if gid else None, g["pattern"], g["explanation_en"], Jsonb(g["examples"])),
        )
        title = data.get("title_en") or s["title"]
        conn.execute(
            "update public.sets set prompt_version = %s, title = %s where id = %s", (prompt_version, title, set_id)
        )
        enqueue(conn, "set.level_check", {"set_id": str(set_id)})


def _vocab_lookup(conn, lemmas: list[str]) -> dict[str, int | None]:
    rows = conn.execute(
        "select lemma, max(jlpt) as jlpt from public.vocab where lemma = any(%s) group by lemma", (lemmas,)
    ).fetchall()
    return {r["lemma"]: r["jlpt"] for r in rows}


@job("set.level_check")
def check_level(ctx: Context, payload: dict) -> None:
    from ..japanese import tokenize

    set_id = payload["set_id"]
    with transaction(ctx.db) as conn:
        s = _set_row(conn, set_id)
        c = require(
            conn.execute("select * from public.set_contents where set_id = %s", (set_id,)).fetchone(), "set contents"
        )
        exprs = conn.execute(
            "select * from public.set_expressions where set_id = %s order by position", (set_id,)
        ).fetchall()
        sg = conn.execute("select pattern from public.set_grammar where set_id = %s", (set_id,)).fetchone()
        sentences = body_sentences(s["material_type"], c["body"])
        text = "\n".join(sentences)
        lemmas = sorted({t.lemma for t in tokenize(text)})
        lookup = _vocab_lookup(conn, lemmas)
        allowed = {e["expression"] for e in exprs}
        for e in exprs:
            allowed.update(t.lemma for t in tokenize(e["expression"].replace("〜", "")))
        if s["material_type"] == "news":
            allowed.update(w["word"] for w in c["body"].get("news_words", []))
        report = level_check(text, s["level"], lookup, allowed)
        overlap = conn.execute(
            """select e.expression, s2.code from public.set_expressions e
               join public.sets s2 on s2.id = e.set_id
               where e.set_id <> %s and s2.level = %s and e.expression = any(%s)""",
            (set_id, s["level"], list(allowed)),
        ).fetchall()
        grammar = conn.execute(
            "select pattern, jlpt from public.grammar where jlpt is null or jlpt >= %s order by jlpt desc, pattern",
            (max(LEVEL_MIN_JLPT[s["level"]] - 1, 1),),
        ).fetchall()

    # Furigana: every kanji word above the level, and every kanji word at intro level.
    min_jlpt = LEVEL_MIN_JLPT[s["level"]]

    def needs_ruby(t) -> bool:
        if s["level"] == "n5":
            return True
        jlpt = lookup.get(t.lemma)
        return jlpt is None or jlpt < min_jlpt or t.lemma in allowed

    furigana = "\n".join(f"<p>{furigana_html(line, needs_ruby)}</p>" for line in sentences)

    grammar_result = None
    if grammar:
        prompt = load_prompt("set.grammar_tags", prompts_dir=ctx.settings.prompts_dir)
        listing = "\n".join(
            f"{i}. {g['pattern']} (N{g['jlpt']})" if g["jlpt"] else f"{i}. {g['pattern']}"
            for i, g in enumerate(grammar, start=1)
        )
        user = (
            f"Level: {s['level']}\nThe set's own grammar point: {sg['pattern'] if sg else 'none'}\n\n"
            f"Text:\n{text}\n\nGrammar list:\n{listing}"
        )
        grammar_result = ctx.ai.run(job_type="set.level_check", prompt=prompt, user=user, related_id=set_id).data

    checks = dict(c["checks"] or {})
    checks.update(
        {
            "vocab": report.as_dict(),
            "grammar": grammar_result,
            "overlap": [{"expression": r["expression"], "set": r["code"]} for r in overlap],
            "kanji_lines": sum(1 for line in sentences if KANJI.search(line)),
            "furigana_is_machine_made": True,
        }
    )
    with transaction(ctx.db) as conn:
        conn.execute(
            "update public.set_contents set checks = %s, body_furigana_html = %s where set_id = %s",
            (Jsonb(checks), furigana, set_id),
        )


@job("set.tts")
def synthesize(ctx: Context, payload: dict) -> None:
    set_id = payload["set_id"]
    with transaction(ctx.db) as conn:
        s = _set_row(conn, set_id)
        c = require(
            conn.execute("select body from public.set_contents where set_id = %s", (set_id,)).fetchone(), "set contents"
        )
        exprs = conn.execute(
            "select * from public.set_expressions where set_id = %s order by position", (set_id,)
        ).fetchall()
    code = s["code"]
    files: list[tuple[str, int | None, str, list[Utterance]]] = []
    if s["material_type"] == "dialogue":
        lines = [Utterance(line["ja"], VOICE_A if line["speaker"] == "A" else VOICE_B) for line in c["body"]["lines"]]
        files.append(("body", None, f"{code}/body.mp3", lines))
    else:
        files.append(("body", None, f"{code}/body.mp3", [Utterance(p) for p in c["body"]["paragraphs"]]))
    for e in exprs:
        files.append(
            (
                "expression",
                e["position"],
                f"{code}/expr-{e['position']}.mp3",
                [Utterance(e["expression"].replace("〜", ""))],
            )
        )
        files.append(("example", e["position"], f"{code}/example-{e['position']}.mp3", [Utterance(e["example_ja"])]))

    uploaded = []
    for kind, pos, path, utterances in files:
        audio = ctx.tts.synthesize(utterances)
        ctx.storage.upload("set-audio", path, audio, "audio/mpeg")
        uploaded.append((kind, pos, path, utterances[0].voice))
    with transaction(ctx.db) as conn:
        conn.execute("delete from public.set_audio where set_id = %s", (set_id,))
        for kind, pos, path, voice in uploaded:
            conn.execute(
                "insert into public.set_audio (set_id, kind, ref_position, storage_path, voice)"
                " values (%s, %s, %s, %s, %s)",
                (set_id, kind, pos, path, voice),
            )


@job("set.render_pdf")
def render_pdf(ctx: Context, payload: dict) -> None:
    from ..pdf import prep_html, render

    set_id = payload["set_id"]
    with transaction(ctx.db) as conn:
        s = _set_row(conn, set_id)
        c = require(
            conn.execute("select * from public.set_contents where set_id = %s", (set_id,)).fetchone(), "set contents"
        )
        exprs = conn.execute(
            "select * from public.set_expressions where set_id = %s order by position", (set_id,)
        ).fetchall()
        g = conn.execute("select * from public.set_grammar where set_id = %s", (set_id,)).fetchone()
    pdf = render(prep_html(s, c, exprs, g))
    ctx.storage.upload("set-pdf", f"{s['code']}.pdf", pdf, "application/pdf")


@job("set.publish")
def publish(ctx: Context, payload: dict) -> None:
    set_id = payload["set_id"]
    with transaction(ctx.db) as conn:
        s = _set_row(conn, set_id)
        if s["status"] == "published":
            return
        if s["status"] != "approved":
            raise PermanentError(f"set is {s['status']}, not approved")
        conn.execute("update public.sets set status = 'published' where id = %s", (set_id,))
        conn.execute(
            """update public.vocab v set first_set_id = %s from public.set_expressions e
               where e.set_id = %s and e.vocab_id = v.id and v.first_set_id is null""",
            (set_id, set_id),
        )
        conn.execute(
            """update public.grammar g set first_set_id = %s from public.set_grammar sg
               where sg.set_id = %s and sg.grammar_id = g.id and g.first_set_id is null""",
            (set_id, set_id),
        )


def build_review_message(s: dict, exprs: list[dict], grammar: dict | None, intro: str | None) -> str:
    i = s["inputs"] or {}
    lines = [
        f"Level: {LEVEL_LABEL[s['level']]}",
        f"Title: {s['title']}",
        f"Scene: {i.get('scene') or intro or ''}",
        "Expressions:",
    ]
    lines += [
        f"{e['position']}. {e['expression']}（{e['reading']}） = {e['meaning_en']} / example: {e['example_ja']}"
        for e in exprs
    ]
    if grammar:
        lines.append(f"Grammar point: {grammar['pattern']} — {grammar['explanation_en']}")
    return "\n".join(lines)


def clean_review_pack(data: dict, positions: set[int]) -> dict:
    """Keeps the parts of a review pack that are usable: known expressions, and quiz items whose answer fits."""
    exprs = [e for e in data.get("expressions", []) if e.get("position") in positions]
    drill = [d for d in data.get("grammar_drill", []) if 0 <= d.get("answer", -1) < len(d.get("choices", []))]
    quiz = []
    for q in data.get("quiz", []):
        if q["kind"] == "order":
            if 2 <= len(q["chunks"]) <= 8 and "".join(q["chunks"]).replace(" ", "") == q["ja"].replace(" ", ""):
                quiz.append({**q, "choices": [], "answer": -1})
        elif 0 <= q["answer"] < len(q["choices"]) and len(set(q["choices"])) == len(q["choices"]) >= 2:
            quiz.append({**q, "chunks": []})
    return {"expressions": exprs, "grammar_drill": drill, "quiz": quiz}


@job("set.review_pack")
def review_pack(ctx: Context, payload: dict) -> None:
    """After a set is approved: extra examples, related words, nuance, a grammar drill and a quiz for review."""
    set_id = payload["set_id"]
    with transaction(ctx.db) as conn:
        s = _set_row(conn, set_id)
        if s["status"] not in ("approved", "published"):
            raise PermanentError("only approved or published sets get a review pack")
        exprs = conn.execute(
            """select position, expression, reading, meaning_en, example_ja from public.set_expressions
               where set_id = %s order by position""",
            (set_id,),
        ).fetchall()
        grammar = conn.execute(
            "select pattern, explanation_en from public.set_grammar where set_id = %s", (set_id,)
        ).fetchone()
        content = conn.execute("select intro_en from public.set_contents where set_id = %s", (set_id,)).fetchone()
    if not exprs:
        raise PermanentError("the set has no expressions")
    prompt = load_prompt("set.review_pack", prompts_dir=ctx.settings.prompts_dir)
    result = ctx.ai.run(
        job_type="set.review_pack",
        prompt=prompt,
        user=build_review_message(s, exprs, grammar, content["intro_en"] if content else None),
        related_id=set_id,
    )
    pack = clean_review_pack(result.data, {e["position"] for e in exprs})
    with transaction(ctx.db) as conn:
        conn.execute(
            """insert into public.review_packs (set_id, content, prompt_version) values (%s, %s, %s)
               on conflict (set_id) do update set content = excluded.content, prompt_version = excluded.prompt_version,
                 created_at = now()""",
            (set_id, Jsonb(pack), prompt.version),
        )
