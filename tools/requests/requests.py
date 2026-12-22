#!/usr/bin/env python3
"""Build and check the request ledger under docs/依頼/.

Each request is one Markdown file in docs/依頼/<recipient>/. Its header table
records who sent it, to whom, and when it was sent, accepted and finished.
This script validates those headers and regenerates the tables in
docs/依頼/README.md and docs/依頼/<recipient>/README.md from them.

    python3 -I tools/requests/requests.py          # rewrite the tables
    python3 -I tools/requests/requests.py --check  # fail on a bad header, warn if the tables are old (CI)
"""

from __future__ import annotations

import argparse
import datetime as dt
import os
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REQUESTS_DIR = ROOT / "docs" / "依頼"

# folder name -> project name
FOLDERS = {
    "app": "nihongo-app",
    "content": "nihongo-content",
    "assets": "nihongo-assets",
    "review": "nihongo-review",
}
SENDERS = set(FOLDERS.values()) | {"ユーザー"}

OPEN_STATES = ("出した", "受けた", "作業中")
CLOSED_STATES = ("済み", "取り下げ")
STATES = OPEN_STATES + CLOSED_STATES

# Requests still "出した" (not yet accepted) after this many days get a warning.
STALE_DAYS = 3

EMPTY = {"", "—", "-", "なし"}
BEGIN = "<!-- requests:begin（tools/requests/requests.py が作る。手で直さない） -->"
END = "<!-- requests:end -->"
CONFLICT = re.compile(r"^(<{7} |={7}$|>{7} )", re.M)
ROW = re.compile(r"^\|\s*([^|]+?)\s*\|\s*(.*?)\s*\|\s*$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
PR_REF = re.compile(r"#(\d+)|/pull/(\d+)")


@dataclass
class Request:
    path: Path
    folder: str
    title: str = ""
    fields: dict[str, str] = field(default_factory=dict)
    errors: list[str] = field(default_factory=list)

    def get(self, key: str) -> str:
        value = self.fields.get(key, "").strip()
        return "" if value in EMPTY else value

    @property
    def state(self) -> str:
        return self.get("状態")

    def date(self, key: str) -> dt.date | None:
        value = self.get(key)
        if not value:
            return None
        try:
            return dt.date.fromisoformat(value)
        except ValueError:
            return None

    def rel(self) -> str:
        return self.path.relative_to(ROOT).as_posix()


def parse(path: Path, folder: str) -> Request:
    req = Request(path=path, folder=folder)
    lines = path.read_text(encoding="utf-8").splitlines()
    for line in lines:
        if line.startswith("# "):
            req.title = line[2:].strip()
            break
    # The first table after the title is the record.
    in_table = False
    for line in lines:
        m = ROW.match(line)
        if m:
            in_table = True
            key, value = m.group(1), m.group(2)
            if set(key) <= {"-", ":", " "} or key == "項目":
                continue
            req.fields.setdefault(key, value)
        elif in_table:
            break
    validate(req)
    return req


def validate(req: Request) -> None:
    e = req.errors
    if not req.title:
        e.append("1 行目に「# 中身」の題がない")
    for key in ("状態", "出す側", "受ける側", "出した日", "受けた日", "済んだ日", "PR"):
        if key not in req.fields:
            e.append(f"記録欄に「{key}」の行がない")
    if e:
        return
    if req.state not in STATES:
        e.append(f"状態「{req.state}」は {' / '.join(STATES)} のどれでもない")
    if req.get("出す側") not in SENDERS:
        e.append(
            f"出す側「{req.get('出す側')}」は {' / '.join(sorted(SENDERS))} のどれでもない"
        )
    if req.get("受ける側") != FOLDERS[req.folder]:
        e.append(
            f"受ける側「{req.get('受ける側')}」が、置いたフォルダ（{FOLDERS[req.folder]}）と違う"
        )
    for key in ("出した日", "受けた日", "済んだ日"):
        value = req.get(key)
        if value and (not DATE.match(value) or req.date(key) is None):
            e.append(f"{key}「{value}」は 2026-12-18 の形の日付でない")
    sent, accepted, done = (
        req.date("出した日"),
        req.date("受けた日"),
        req.date("済んだ日"),
    )
    if not sent:
        e.append("出した日がない")
    if req.state in ("受けた", "作業中", "済み") and not accepted:
        e.append(f"状態が「{req.state}」なのに、受けた日がない")
    if req.state in CLOSED_STATES and not done:
        e.append(f"状態が「{req.state}」なのに、済んだ日がない")
    if req.state in OPEN_STATES and done:
        e.append(f"状態が「{req.state}」なのに、済んだ日がある")
    if req.state == "出した" and accepted:
        e.append(
            "状態が「出した」なのに、受けた日がある（受けたら状態を「受けた」にする）"
        )
    if (
        req.state == "済み"
        and not req.get("PR")
        and req.fields.get("PR", "").strip() != "なし"
    ):
        e.append("状態が「済み」なのに、PR がない（PR がなければ「なし」と書く）")
    dates = [d for d in (sent, accepted, done) if d]
    if dates != sorted(dates):
        e.append("日付の順が、出した日 ≦ 受けた日 ≦ 済んだ日 になっていない")
    if sent and not req.path.name.startswith(sent.isoformat()):
        e.append(f"ファイル名が出した日（{sent.isoformat()}）で始まっていない")


def load() -> list[Request]:
    reqs = []
    for folder in FOLDERS:
        d = REQUESTS_DIR / folder
        if not d.is_dir():
            continue
        for p in sorted(d.glob("*.md")):
            if p.name != "README.md":
                reqs.append(parse(p, folder))
    for p in sorted(REQUESTS_DIR.glob("*.md")):
        if p.name != "README.md":
            r = Request(path=p, folder="")
            r.errors.append(
                "依頼は受ける側のフォルダ（app/・content/・assets/・review/）に置く"
            )
            reqs.append(r)
    return reqs


def short(project: str) -> str:
    return project.removeprefix("nihongo-")


def link(req: Request, base: Path) -> str:
    target = os.path.relpath(req.path, base).replace(os.sep, "/")
    return f"[{req.title}]({target})"


def pr_cell(req: Request) -> str:
    value = req.get("PR")
    if not value:
        return "—"

    def repl(m: re.Match[str]) -> str:
        n = m.group(1) or m.group(2)
        return f"[#{n}](https://github.com/s1300105/nihongo-school/pull/{n})"

    if value.startswith("http"):
        return PR_REF.sub(repl, value) if PR_REF.search(value) else value
    return PR_REF.sub(repl, value)


def tables(reqs: list[Request], base: Path, with_recipient: bool) -> str:
    key = lambda r: (r.get("出した日"), r.path.name)
    open_reqs = sorted((r for r in reqs if r.state in OPEN_STATES), key=key)
    closed = sorted(
        (r for r in reqs if r.state in CLOSED_STATES), key=key, reverse=True
    )

    def who(r: Request) -> str:
        sender = (
            short(r.get("出す側"))
            if r.get("出す側") in FOLDERS.values()
            else r.get("出す側")
        )
        return f"{sender} → {short(r.get('受ける側'))}" if with_recipient else sender

    head_who = "出す側 → 受ける側" if with_recipient else "出す側"
    out = ["## 出ている依頼", ""]
    if open_reqs:
        out += [
            f"| 出した日 | {head_who} | 中身 | 状態 | 受けた日 |",
            "|---|---|---|---|---|",
        ]
        for r in open_reqs:
            out.append(
                f"| {r.get('出した日')} | {who(r)} | {link(r, base)} | {r.state} | {r.get('受けた日') or '—'} |"
            )
    else:
        out.append("（今はない）")
    out += ["", "## 済み・取り下げ", ""]
    if closed:
        out += [
            f"| 出した日 | {head_who} | 中身 | 状態 | 受けた日 | 済んだ日 | PR |",
            "|---|---|---|---|---|---|---|",
        ]
        for r in closed:
            out.append(
                f"| {r.get('出した日')} | {who(r)} | {link(r, base)} | {r.state} "
                f"| {r.get('受けた日') or '—'} | {r.get('済んだ日')} | {pr_cell(r)} |"
            )
    else:
        out.append("（まだない）")
    return "\n".join(out)


def splice(text: str, block: str, path: Path) -> str:
    if BEGIN not in text or END not in text:
        raise SystemExit(f"{path.relative_to(ROOT)}: {BEGIN} と {END} の印がない")
    before, rest = text.split(BEGIN, 1)
    _, after = rest.split(END, 1)
    return f"{before}{BEGIN}\n\n{block}\n\n{END}{after}"


def render(reqs: list[Request]) -> dict[Path, str]:
    ok = [r for r in reqs if not r.errors]
    out = {}
    index = REQUESTS_DIR / "README.md"
    out[index] = splice(
        index.read_text(encoding="utf-8"), tables(ok, REQUESTS_DIR, True), index
    )
    for folder in FOLDERS:
        p = REQUESTS_DIR / folder / "README.md"
        mine = [r for r in ok if r.folder == folder]
        out[p] = splice(p.read_text(encoding="utf-8"), tables(mine, p.parent, False), p)
    return out


def conflicted(paths: list[Path]) -> list[Path]:
    """Files with the marks a merge leaves (they were once merged into the plan, with both sides kept)."""
    return [p for p in paths if CONFLICT.search(p.read_text(encoding="utf-8"))]


def stale(reqs: list[Request], today: dt.date) -> list[Request]:
    return [
        r
        for r in reqs
        if not r.errors
        and r.state == "出した"
        and (today - r.date("出した日")).days > STALE_DAYS
    ]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument(
        "--check", action="store_true", help="書き換えず、記録欄に間違いがあれば失敗する"
    )
    ap.add_argument("--today", help="古い依頼を調べる日（既定は今日）")
    args = ap.parse_args(argv)
    today = (
        dt.date.fromisoformat(args.today)
        if args.today
        else dt.datetime.now(dt.UTC).date()
    )
    gh = os.environ.get("GITHUB_ACTIONS") == "true"

    reqs = load()
    failed = False
    for r in reqs:
        for msg in r.errors:
            failed = True
            print(
                f"::error file={r.rel()}::{msg}" if gh else f"エラー {r.rel()}: {msg}"
            )

    for path in conflicted([*REQUESTS_DIR.rglob("*.md"), ROOT / "docs" / "計画.md"]):
        failed = True
        rel = path.relative_to(ROOT).as_posix()
        msg = "ぶつかりの印（<<<<<<< など）が残っている。どちらの行を残すかを選んで消す"
        print(f"::error file={rel}::{msg}" if gh else f"エラー {rel}: {msg}")

    for path, text in render(reqs).items():
        if path.read_text(encoding="utf-8") == text:
            continue
        if args.check:
            # A warning only: a work PR leaves the tables alone, as every other PR changes them too and each merge
            # would put it in conflict with main. The next request PR writes them again.
            rel = path.relative_to(ROOT).as_posix()
            msg = "一覧が依頼のファイルより古い（次の依頼専用の PR で作り直す）"
            print(f"::warning file={rel}::{msg}" if gh else f"警告 {rel}: {msg}")
        else:
            path.write_text(text, encoding="utf-8")
            print(f"書き直した: {path.relative_to(ROOT).as_posix()}")

    for r in stale(reqs, today):
        days = (today - r.date("出した日")).days
        msg = (
            f"{r.get('受ける側')} あての依頼が、出してから {days} 日、受けられていない"
        )
        print(f"::warning file={r.rel()}::{msg}" if gh else f"警告 {r.rel()}: {msg}")

    n_open = sum(1 for r in reqs if r.state in OPEN_STATES)
    print(f"依頼 {len(reqs)} 件（出ている {n_open} 件）")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
