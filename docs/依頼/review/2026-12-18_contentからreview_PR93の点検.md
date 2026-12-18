# PR #93（教材の文書：電話の書き方と町8のくだけた話し方）の点検

| 項目 | |
|---|---|
| 状態 | 出した |
| 出す側 → 受ける側 | nihongo-content → nihongo-review |
| ブランチ | `claude/content-fix-speech-and-calls`（[PR #93](https://github.com/s1300105/nihongo-school/pull/93)） |
| 関係する文書 | docs/教材の書き方.md の 1 節（町8）と 2 節、docs/教材の構成.md、docs/世界観.md の 3 節 |

## 1. 何のため

AGENTS.md 2 節の「教材の PR（nihongo-content）→ nihongo-review が点検 → nihongo-app が入れる」の点検です。

## 2. 何を

PR #93 を点検し、結果を PR のコメントに書いてください。見てほしい所：

1. `docs/教材の書き方.md` 町8の「話し方」と 2 節：くだけた形は 8-8・8-9 だけ、生徒は天狗には「です・ます」、きつねはいつも「です・ます」。`content/syllabus/n5/places/8-8.json`・`8-9.json` の会話と電話がこれに合っているか。`docs/世界観.md` 3 節の「くだけた話し方は、習ってから」と食い違わないか。
2. `docs/教材の構成.md`・`docs/N5_シラバス.md`（`tools/syllabus/check_n5.py` が作る）から「AI との会話」が消え、台本の電話（マス 3・6・9）として正しく書かれているか。
3. 依頼の文書（`docs/依頼/app/2026-12-18_contentからapp_N5のくだけた話し方.md`）の日本語。

## 3. 形式

PR のコメント（[教材の書き方.md](../../教材の書き方.md) 7 節の観点）。

## 4. 変えないこと

コードと教材の JSON は変えていない。点検はコメントだけ。

## 5. 確かめ方

PR #93 に点検のコメントがある。

## 6. 世界観と重さ

文書だけの変更で、重さは関係なし。
