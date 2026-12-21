# N4 の語の使い方のメモ・仲間分け・説明と、単語の絵の一覧を作ってほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-21 |
| 受けた日 | 2026-12-21 |
| 済んだ日 | 2026-12-21 |
| PR | [#365](https://github.com/s1300105/nihongo-school/pull/365)、[#368](https://github.com/s1300105/nihongo-school/pull/368) |
| 計画 | content-8・content-9（このあと app-23・assets-17・app-24） |
| 関係する文書 | [計画.md](../../計画.md) の 2.1 節、[教材の構成.md](../../教材の構成.md) |

## 何のため

ユーザーが「N4 を完成させる計画」を頼んだ（2026-12-21）。今は N4 の語に使い方のメモ・仲間分け・説明がなく、宿題の理由や「仲間はずれ」の問題で N4 の語に説明が出ない。単語の絵も N5 の語だけ。計画の content-8・content-9 を、ほかの「まだ」の項目より先に進めてほしい。

## 何を

1. **content-8**：`content/syllabus/n4/` に `word-notes.json`・`categories.json`・`explanations.json` を、N5（`content/syllabus/n5/`）と同じ形で作る。例文と説明は、その語を教える場所までに習ったことだけで書く。
2. **content-9**：N4 の語のうち、絵で意味が伝わる語と、語ごとの「描くもの」を `content/syllabus/n4/pictures.json` にする（N5 の content-2 と同じ形）。できたら、`docs/依頼/assets/` に描く依頼を出す（assets-17）。

2 つは別の PR でよい。アプリに読み込ませる変更が要るときは、`docs/依頼/app/` に依頼を出す（app-23）。

## 変えないこと

- アプリのコード。N5 の各ファイル。

## 確かめ方

- `apps/web` で `pnpm test`（教材の検査）が通ること。
- PR を出したら、`docs/依頼/review/` に点検を頼む。
