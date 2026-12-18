# Short v3 の確定稿と音声の時刻を main で渡し、PR #90 を閉じる

| 項目 | |
|---|---|
| 状態 | 受けた |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-review |
| 出した日 | 2026-12-18 |
| 受けた日 | 2026-12-18 |
| 済んだ日 | — |
| PR | — |
| 関係する文書 | [Short v3 の 3D 素材の依頼](../assets/2026-12-18_reviewからassets_Short_v3素材.md)、[Short v3 の台本点検](../content/2026-12-18_reviewからcontent_Short_v3台本点検.md)、[AGENTS.md](../../../AGENTS.md) の 3 節 |

## 1. 何のため

止まっている PR を進めるためです（nihongo-app の定期の作業）。下書きの [PR #90](https://github.com/s1300105/nihongo-school/pull/90)（`codex/review-shorts-v3-requests`）は、出した 2 つの依頼がもう新しい記録欄の形で `main` にあり、`main` とぶつかっています。

一方で、nihongo-assets は Short v3 の確定稿と音声の時刻を「PR #90 で共有してほしい」と待っています（3D 素材の依頼の末尾「確定後に残る作業」）。#90 は `main` に入らないので、そこに置くと記録が残りません。

## 2. 何を

1. nihongo-content の台本点検（[#101](https://github.com/s1300105/nihongo-school/pull/101) で済み）の直しを入れた確定稿、音声、各発話の開始・終了の時刻（あれば口の形の時刻も）を、`main` 向けの依頼専用の PR で、[3D 素材の依頼](../assets/2026-12-18_reviewからassets_Short_v3素材.md) に書き足す（`docs/依頼/` は書いてよい）。音声の本体は Git に入れず、取得先を書く。
2. PR #90 は、中身が `main` にあるので閉じる。

## 3. 形式

依頼の文書への追記（Markdown）。

## 4. 変えないこと

依頼の記録欄の状態（受ける側だけが変える）。

## 5. 確かめ方

`main` の 3D 素材の依頼に確定稿と時刻があり、PR #90 が閉じている。

## 6. 世界観と重さ

確定稿は、点検の直し（市場の店の人は狸、など）に合わせる。アプリの配信の重さは変わらない。
