"""Tests for tools/requests/requests.py. Run: python3 -I tools/requests/test_requests.py"""

import datetime as dt
import importlib.util
import sys
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "requests_ledger", Path(__file__).with_name("requests.py")
)
rl = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = rl
spec.loader.exec_module(rl)

GOOD = """# 町9の地図

| 項目 | |
|---|---|
| 状態 | {state} |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-assets |
| 出した日 | 2026-12-10 |
| 受けた日 | {accepted} |
| 済んだ日 | {done} |
| PR | {pr} |
| ブランチ | — |

本文
"""


def make(tmp: Path, name="2026-12-10_appからassets_町9.md", folder="assets", **kw):
    vals = {"state": "出した", "accepted": "—", "done": "—", "pr": "—"} | kw
    d = tmp / folder
    d.mkdir(parents=True, exist_ok=True)
    p = d / name
    p.write_text(GOOD.format(**vals), encoding="utf-8")
    return rl.parse(p, folder)


class ParseTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def test_good_sent(self):
        r = make(self.tmp)
        self.assertEqual(r.errors, [])
        self.assertEqual(r.title, "町9の地図")
        self.assertEqual(r.state, "出した")

    def test_done_needs_dates_and_pr(self):
        r = make(self.tmp, state="済み")
        self.assertTrue(any("受けた日" in e for e in r.errors))
        self.assertTrue(any("済んだ日" in e for e in r.errors))
        self.assertTrue(any("PR" in e for e in r.errors))
        r = make(
            self.tmp, state="済み", accepted="2026-12-11", done="2026-12-12", pr="#95"
        )
        self.assertEqual(r.errors, [])
        r = make(
            self.tmp, state="済み", accepted="2026-12-11", done="2026-12-12", pr="なし"
        )
        self.assertEqual(r.errors, [])

    def test_wrong_folder(self):
        r = make(self.tmp, folder="app")
        self.assertTrue(any("フォルダ" in e for e in r.errors))

    def test_bad_order_and_state(self):
        r = make(self.tmp, state="受けた", accepted="2026-12-09")
        self.assertTrue(any("日付の順" in e for e in r.errors))
        r = make(self.tmp, state="終わった")
        self.assertTrue(any("状態" in e for e in r.errors))
        r = make(self.tmp, accepted="2026-12-11")
        self.assertTrue(any("受けた日がある" in e for e in r.errors))

    def test_file_name_date(self):
        r = make(self.tmp, name="2026-12-11_appからassets_町9.md")
        self.assertTrue(any("ファイル名" in e for e in r.errors))

    def test_stale(self):
        r = make(self.tmp)
        self.assertEqual(rl.stale([r], dt.date(2026, 12, 13)), [])
        self.assertEqual(rl.stale([r], dt.date(2026, 12, 14)), [r])
        r2 = make(self.tmp, state="受けた", accepted="2026-12-11")
        self.assertEqual(rl.stale([r2], dt.date(2026, 12, 30)), [])

    def test_tables(self):
        a = make(self.tmp)
        b = make(
            self.tmp,
            name="2026-12-10_appからassets_b.md",
            state="済み",
            accepted="2026-12-11",
            done="2026-12-12",
            pr="#95",
        )
        out = rl.tables([a, b], self.tmp, True)
        opened, closed = out.split("## 済み・取り下げ")
        self.assertIn("app → assets", opened)
        self.assertIn("(assets/2026-12-10_appからassets_町9.md)", opened)
        self.assertIn(
            "[#95](https://github.com/s1300105/nihongo-school/pull/95)", closed
        )

    def test_conflict_marks(self):
        with tempfile.TemporaryDirectory() as d:
            good, bad = Path(d, "good.md"), Path(d, "bad.md")
            good.write_text("| a |\n|---|\n", encoding="utf-8")
            bad.write_text("<<<<<<< HEAD\n| a |\n=======\n>>>>>>> origin/main\n", encoding="utf-8")
            self.assertEqual(rl.conflicted([good, bad]), [bad])

    def test_splice_keeps_outside(self):
        text = f"head\n{rl.BEGIN}\nold\n{rl.END}\ntail\n"
        self.assertEqual(
            rl.splice(text, "new", Path(rl.ROOT / "x")),
            f"head\n{rl.BEGIN}\n\nnew\n\n{rl.END}\ntail\n",
        )


class RepoTest(unittest.TestCase):
    def test_repo_ledger_is_valid(self):
        # (whether the tables are up to date is a warning of --check: a work PR leaves them alone)
        reqs = rl.load()
        for r in reqs:
            self.assertEqual(r.errors, [], r.rel())
        self.assertEqual(len(rl.render(reqs)), 1 + len(rl.FOLDERS))


if __name__ == "__main__":
    unittest.main()
