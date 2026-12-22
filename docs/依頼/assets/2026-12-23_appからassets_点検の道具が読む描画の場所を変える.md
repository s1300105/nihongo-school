# 点検の道具（compare.cjs）が読む描画の場所を変える

| 項目 | 内容 |
|---|---|
| 状態 | 受けた |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-assets |
| 出した日 | 2026-12-23 |
| 受けた日 | 2026-12-23 |
| 済んだ日 | — |
| PR | — |
| 関係する文書 | [地図](../../../tools/world/README.md)、[計画 app-73・app-75](../../計画.md) |

## 何が変わったか

PR #564 で、3D の地図の描画を `apps/web/src/components/journey/map.tsx` から `scene.ts` に移しました（three.js を、画面のあとから読むため）。描画の中身と、変数や行の書き方は変えていません。

`tools/world/compare.cjs` は `map.tsx` を読むときに中の行を置き換えて測っているので、#564 が入ったあとは置き換えが効かず、`window.finished` が立たないまま時間切れになるはずです（こちらでは動かしていません）。

## 頼みたいこと

1. 置き換える先を `journey/scene.ts` にする（`onLoad` の `filter` を `/journey\/scene\.ts$/`、`loader` を `"ts"` に）。置き換える文字列はそのまま `scene.ts` にあります。`codex/assets-walk-visibility` の `--walk` の置き換えも同じです。
2. 置き換えが 1 つも効かなかったときは、時間切れを待たずに止まって知らせるようにする。

急ぎではありませんが、次に測るときまでに要ります。門を透かす仕事（app-75）は、こちらで別に進めます。
