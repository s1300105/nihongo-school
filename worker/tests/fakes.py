"""Test doubles: a fake Claude client that answers by output schema, and sample AI outputs."""

from __future__ import annotations

import json
from collections.abc import Callable
from types import SimpleNamespace
from typing import Any

from app.schemas import api_schema

SCHEMA_NAMES = [
    "set_content.dialogue",
    "set_content.news",
    "grammar_tags",
    "practice_summary",
    "mistake_list",
    "lesson_brief",
    "cards_drills",
    "diary_correction",
    "weekly_report",
    "review_pack",
]


def message(text: str, stop_reason: str = "end_turn", input_tokens: int = 1000, output_tokens: int = 500):
    return SimpleNamespace(
        content=[SimpleNamespace(type="text", text=text)],
        usage=SimpleNamespace(
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            cache_read_input_tokens=0,
            cache_creation_input_tokens=0,
        ),
        stop_reason=stop_reason,
        model="test-model",
    )


class FakeClient:
    """Answers each request with responses[schema name] (a value, or a function of the user message)."""

    def __init__(self, responses: dict[str, Any] | None = None):
        self.responses = responses or {}
        self.calls: list[dict] = []

    def schema_name(self, params: dict) -> str | None:
        fmt = params.get("output_config", {}).get("format")
        if not fmt:
            return None
        for name in SCHEMA_NAMES:
            if api_schema(name) == fmt["schema"]:
                return name
        raise AssertionError("unknown schema in request")

    def create_message(self, **params):
        self.calls.append(params)
        name = self.schema_name(params)
        value = self.responses[name]
        if isinstance(value, Callable):
            value = value(params["messages"][0]["content"])
        if isinstance(value, SimpleNamespace):
            return value
        return message(json.dumps(value, ensure_ascii=False))


EXPRESSIONS = [
    (
        "予約している",
        "よやくしている",
        "to have a reservation",
        "レストランを予約しています。",
        "I have a reservation.",
    ),
    ("〜でお願いします", "〜でおねがいします", "..., please (choosing)", "カードでお願いします。", "By card, please."),
    ("何時から", "なんじから", "from what time", "授業は何時からですか。", "What time does class start?"),
    ("〜まで", "〜まで", "until", "5時まで働きます。", "I work until 5."),
    ("預ける", "あずける", "to leave with someone", "コートを預けます。", "I'll check my coat."),
    ("付いている", "ついている", "to be included", "朝ご飯が付いています。", "Breakfast is included."),
    ("大浴場", "だいよくじょう", "large shared bath", "大浴場は広いです。", "The big bath is large."),
    ("〜はどこですか", "〜はどこですか", "where is ...?", "駅はどこですか。", "Where is the station?"),
]


def dialogue_set() -> dict:
    return {
        "title_ja": "旅館にチェックインする",
        "title_en": "Checking in at a ryokan",
        "intro_en": "Alex arrives at a ryokan.\nAlex talks to the staff.\nAlex wants to check in.",
        "translation_en": "Staff: Welcome. Alex: I have a reservation...",
        "body": {
            "culture_en": "Guests take off their shoes at the entrance.",
            "lines": [
                {"speaker": "B", "name": "スタッフ", "ja": "いらっしゃいませ。", "en": "Welcome."},
                {
                    "speaker": "A",
                    "name": "アレックス",
                    "ja": "予約しているアレックスです。",
                    "en": "I'm Alex, I have a reservation.",
                },
                {"speaker": "B", "name": "スタッフ", "ja": "朝ご飯が付いています。", "en": "Breakfast is included."},
                {
                    "speaker": "A",
                    "name": "アレックス",
                    "ja": "荷物を預けてもいいですか。",
                    "en": "May I leave my luggage?",
                },
                {
                    "speaker": "B",
                    "name": "スタッフ",
                    "ja": "はい。大浴場は何時からですか、とよく聞かれます。",
                    "en": "...",
                },
                {"speaker": "A", "name": "アレックス", "ja": "大浴場はどこですか。", "en": "Where is the large bath?"},
            ],
            "style_switch": [
                {
                    "original_ja": "荷物を預けてもいいですか。",
                    "switched_ja": "荷物、置いといていい？",
                    "note_en": "casual",
                },
                {"original_ja": "大浴場はどこですか。", "switched_ja": "お風呂どこ？", "note_en": "casual"},
                {"original_ja": "予約しています。", "switched_ja": "予約してるよ。", "note_en": "casual"},
            ],
        },
        "expressions": [
            {"expression": e, "reading": r, "meaning_en": m, "example_ja": xj, "example_en": xe}
            for e, r, m, xj, xe in EXPRESSIONS
        ],
        "grammar": {
            "pattern": "〜てもいいですか",
            "explanation_en": "Asking for permission.",
            "examples": [
                {"ja": "写真を撮ってもいいですか。", "en": "May I take a photo?"},
                {"ja": "座ってもいいですか。", "en": "May I sit?"},
            ],
        },
        "comprehension": [{"question_ja": "朝ご飯は付いていますか。", "answer_ja": "はい。"}] * 3,
        "practice": {
            "recall": [
                {
                    "en": f"Sentence {i}",
                    "ja": e[0],
                    "expression_position": i,
                    "accepted": [],
                    "hint_en": "Start with ...",
                }
                for i, e in enumerate(EXPRESSIONS, start=1)
            ],
            "roleplays": [
                {
                    "title_en": "Check-in",
                    "situation_en": "At the front desk",
                    "ai_role": "staff",
                    "learner_role": "guest",
                    "goal_en": "Check in",
                    "opening_ja": "いらっしゃいませ。",
                    "checklist_positions": [1, 5, 6],
                }
            ],
        },
        "lesson_guide": {
            "variation_cards": [{"situation_en": "No reservation found", "model_exchange_ja": "…"}],
            "questions": [{"kind": "experience", "question_ja": "旅行で困ったことは？", "model_answer_ja": "…"}],
        },
        "uncertain": ["Culture point about shoes"],
    }


GRAMMAR_TAGS = {
    "items": [
        {
            "pattern": "〜てもいいですか",
            "in_list": True,
            "jlpt": 5,
            "example_from_text": "預けてもいいですか",
            "above_level": False,
        }
    ],
    "notes": "",
}

PRACTICE_SUMMARY = {
    "used_expressions": [1, 6],
    "struggled_expressions": [5],
    "mistakes": [
        {
            "said": "荷物を預かってもいいですか",
            "correct": "荷物を預けてもいいですか",
            "type": "vocabulary",
            "note_en": "預ける is for your own things.",
        }
    ],
    "more_natural": [],
    "tip_en": "Try 預ける in the lesson.",
}


def mistake_list(user: str) -> dict:
    return {
        "mistakes": [
            {
                "said": "大浴場がどこ",
                "correct": "大浴場はどこですか",
                "type": "particle",
                "note_en": "Use は.",
                "maybe_asr_error": False,
                "timestamp_ms": 0,
            },
            {
                "said": "予約するです",
                "correct": "予約しています",
                "type": "conjugation",
                "note_en": "Use ている.",
                "maybe_asr_error": True,
                "timestamp_ms": 5000,
            },
        ],
        "expression_uses": [
            {"position": 1, "count": 2, "correct": True},
            {"position": 5, "count": 1, "correct": False},
        ],
        "good_moments": [{"quote": "朝ご飯は付いていますか", "note_en": "Natural question."}],
    }


def lesson_brief(user: str) -> dict:
    labels = sorted({part.split('"')[0] for part in user.split('"label": "')[1:]})
    return {
        "students": [
            {
                "label": lbl,
                "struggled": [
                    {
                        "expression": "預ける",
                        "evidence": "mixed up in practice",
                        "question_ja": "荷物を預けたことがありますか。",
                    }
                ],
                "recurring_mistakes": [],
                "not_prepared": ["review"],
            }
            for lbl in labels
        ],
        "group": {"common_struggles": ["〜てもいいですか"], "focus_ja": "全員に一度ずつ言わせる。"},
    }


CARDS_DRILLS = {
    "mistake_cards": [{"mistake_index": 0, "front": "You said: 大浴場がどこ Fix it.", "back": "大浴場はどこですか"}],
    "fix_items": [{"prompt": "大浴場がどこ", "accepted": ["大浴場はどこですか"], "explanation_en": "Use は."}] * 3,
    "cloze_items": [
        {
            "sentence_with_blank": "荷物を＿＿もいいですか。",
            "accepted": ["預けて"],
            "expression_position": 5,
            "en": "May I leave my luggage?",
        }
    ]
    * 3,
}

DIARY = {
    "corrected_text": "週末は京都に行きました。",
    "corrections": [
        {
            "said": "京都で行きました",
            "correct": "京都に行きました",
            "type": "particle",
            "note_en": "Destination takes に.",
        }
    ],
    "good_points_en": ["Good past tense."],
    "try_next": ["〜てもいいですか"],
}

WEEKLY = {
    "headline_en": "A good week!",
    "pattern_tip_en": None,
    "encouragement_en": "Keep going.",
    "next_goal_en": "Use 預ける once in conversation.",
}


def review_pack() -> dict:
    ex = [{"ja": f"例文{i}です。", "en": f"Example {i}."} for i in range(3)]
    return {
        "expressions": [
            {
                "position": p,
                "examples": ex,
                "related": [{"ja": "予約", "en": "reservation"}],
                "nuance_en": "Polite.",
                "variant_ja": "",
            }
            for p in range(1, 9)
        ]
        + [{"position": 12, "examples": ex, "related": [], "nuance_en": "", "variant_ja": ""}],  # not in the set
        "grammar_drill": [
            {
                "ja_with_blank": "写真を撮って＿＿。",
                "choices": ["もいいですか", "もいいです", "ください"],
                "answer": 0,
                "en": "May I take a photo?",
            },
            {"ja_with_blank": "座って＿＿。", "choices": ["もいいですか"], "answer": 3, "en": "bad answer index"},
        ],
        "quiz": [
            {
                "kind": "choose",
                "prompt_en": "At the front desk.",
                "ja": "予約しています。",
                "ja_with_blank": "",
                "chunks": [],
                "choices": ["予約しています。", "予約します。", "予約でした。"],
                "answer": 0,
                "explanation_en": "Ongoing state.",
                "expression_position": 1,
            },
            {
                "kind": "order",
                "prompt_en": "Until 10.",
                "ja": "10時までです。",
                "ja_with_blank": "",
                "chunks": ["10時", "まで", "です。"],
                "choices": [],
                "answer": -1,
                "explanation_en": "まで = until.",
                "expression_position": 4,
            },
            {
                "kind": "order",
                "prompt_en": "Broken.",
                "ja": "10時までです。",
                "ja_with_blank": "",
                "chunks": ["10時", "から"],
                "choices": [],
                "answer": -1,
                "explanation_en": "",
                "expression_position": 4,
            },
            {
                "kind": "listen",
                "prompt_en": "",
                "ja": "大浴場はどこですか。",
                "ja_with_blank": "",
                "chunks": [],
                "choices": ["Where is the bath?", "Where is the bath?"],
                "answer": 0,
                "explanation_en": "",
                "expression_position": 8,
            },
        ],
    }
