"""Tests for tools/syllabus/repeats.py. Run: python3 -I tools/syllabus/test_repeats.py"""

import importlib.util
import sys
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("repeats", Path(__file__).with_name("repeats.py"))
repeats = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = repeats
spec.loader.exec_module(repeats)

VOCAB = repeats.words()


class FormTest(unittest.TestCase):
    def test_names_are_nouns(self):
        self.assertEqual(repeats.form("私は日本人です。", VOCAB), "NはNです。")
        self.assertEqual(repeats.form("たぬきさんは先生です。", VOCAB), "NはNです。")
        self.assertEqual(repeats.form("ワラシさんは学生です。", VOCAB), "NはNです。")

    def test_no_noun_inside_a_longer_word(self):
        self.assertNotIn("昨N", repeats.form("昨日は月曜日でした。", VOCAB))

    def test_numbers(self):
        self.assertEqual(repeats.form("りんごは一つ百円です。", VOCAB), repeats.form("みかんは一つ五十円です。", VOCAB))


if __name__ == "__main__":
    unittest.main()
