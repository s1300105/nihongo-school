"""Tests that need no database."""

from __future__ import annotations

import json

import pytest

from app.ai import AI, AIError, PermanentAIError
from app.config import REPO_ROOT, Prices, Settings
from app.japanese import furigana_html, level_check, ruby
from app.prompts import load_prompt
from app.pseudonym import Pseudonymizer
from app.schemas import api_schema, validate
from app.speech import Utterance, build_ssml

from .fakes import SCHEMA_NAMES, FakeClient, dialogue_set, message

UNSUPPORTED = {"minLength", "maxLength", "minimum", "maximum", "minItems", "maxItems", "multipleOf", "pattern"}


def walk(node, path="$"):
    if isinstance(node, dict):
        yield path, node
        for k, v in node.items():
            yield from walk(v, f"{path}.{k}")
    elif isinstance(node, list):
        for i, v in enumerate(node):
            yield from walk(v, f"{path}[{i}]")


@pytest.mark.parametrize("name", SCHEMA_NAMES)
def test_schema_is_accepted_by_structured_outputs(name):
    for path, node in walk(api_schema(name)):
        if node.get("type") == "object":
            assert node.get("additionalProperties") is False, path
            assert set(node["required"]) == set(node["properties"]), path
        bad = UNSUPPORTED & {k for k in node if not path.endswith(".properties")}
        assert not bad, f"{path} uses {bad}"


def test_every_prompt_loads_and_names_an_existing_schema():
    folders = [p for p in (REPO_ROOT / "prompts").iterdir() if p.is_dir()]
    assert folders
    for folder in folders:
        prompt = load_prompt(folder.name)
        assert prompt.system
        assert prompt.effort in {"low", "medium", "high", "xhigh", "max"}
        if prompt.schema:
            api_schema(prompt.schema)


def test_sample_set_matches_schema():
    validate("set_content.dialogue", dialogue_set())


def test_pseudonymizer_masks_and_restores():
    p = Pseudonymizer({"id-1": "Emma Stone", "id-2": "Ken"})
    masked = p.mask("Emma said hello to ken. Emma Stone left.")
    assert "Emma" not in masked and "ken" not in masked.lower()
    assert masked == "S1 said hello to S2. S1 left."
    assert p.unmask("S1 and S2 (set S001)") == "Emma Stone and Ken (set S001)"
    assert p.unmask_obj({"a": ["S2"]}) == {"a": ["Ken"]}


def test_ruby_keeps_okurigana_outside():
    assert ruby("預けて", "あずけて") == "<ruby>預<rt>あず</rt></ruby>けて"
    assert ruby("お願い", "おねがい") == "お<ruby>願<rt>ねが</rt></ruby>い"
    assert ruby("ここ", "ここ") == "ここ"


def test_furigana_only_where_needed():
    out = furigana_html("荷物を預けます", needs_ruby=lambda t: t.lemma == "預ける")
    assert "<ruby>預<rt>あず</rt></ruby>" in out
    assert "<ruby>荷物" not in out


def test_level_check_flags_words_above_level():
    report = level_check("荷物を預けてもいいですか。", "n4", {"荷物": 4, "預ける": 3, "いい": 5}, set())
    assert [w["lemma"] for w in report.above_level] == ["預ける"]
    allowed = level_check("荷物を預けてもいいですか。", "n4", {"荷物": 4, "預ける": 3}, {"預ける"})
    assert allowed.above_level == []


def test_ssml_uses_two_voices_and_escapes():
    ssml = build_ssml([Utterance("A&B", "v1"), Utterance("こんにちは", "v2")])
    assert 'name="v1"' in ssml and 'name="v2"' in ssml and "A&amp;B" in ssml


def test_prices():
    assert Prices(4, 20, 0.2, 5).cost(1_000_000, 100_000, 0, 0) == pytest.approx(6.0)


def _ai(client):
    return AI(Settings(anthropic_model="test-model"), None, client)


def test_ai_requests_structured_output_with_cached_system_prompt():
    client = FakeClient(
        {"diary_correction": {"corrected_text": "h", "corrections": [], "good_points_en": [], "try_next": []}}
    )
    result = _ai(client).run(job_type="diary.correct", prompt=load_prompt("diary.correct"), user="{}")
    assert result.data["corrected_text"] == "h"
    params = client.calls[0]
    assert params["model"] == "test-model"
    assert params["system"][0]["cache_control"] == {"type": "ephemeral"}
    assert params["output_config"]["effort"] == "medium"
    assert params["output_config"]["format"]["type"] == "json_schema"


def test_ai_errors():
    prompt = load_prompt("diary.correct")
    with pytest.raises(PermanentAIError):
        _ai(FakeClient({"diary_correction": message("", stop_reason="refusal")})).run(
            job_type="x", prompt=prompt, user="{}"
        )
    with pytest.raises(AIError):
        _ai(FakeClient({"diary_correction": message(json.dumps({"corrected_text": 1}))})).run(
            job_type="x", prompt=prompt, user="{}"
        )
    with pytest.raises(PermanentAIError):
        AI(Settings(), None, FakeClient()).run(job_type="x", prompt=prompt, user="{}")


def test_email_links_point_to_real_routes():
    from app.jobs.ops import render_email

    subject, body = render_email("review_ready", {}, "https://school.example/")
    assert subject == "New review cards are ready"
    assert 'href="https://school.example/review"' in body


def test_generate_message_carries_the_unit_goal():
    from app.jobs.sets import build_generate_message

    s = {
        "level": "n5",
        "title": "At the station",
        "material_type": "dialogue",
        "inputs": {
            "scene": "Buying a ticket",
            "unit": {"title": "Going out", "goal": "Say where you go.", "focus": ["で (by train)"]},
        },
    }
    msg = build_generate_message(s, [])
    assert "Unit: Going out. Goal: Say where you go." in msg
    assert "Unit focus: で (by train)" in msg
    assert "Unit:" not in build_generate_message({**s, "inputs": {"scene": "x"}}, [])
