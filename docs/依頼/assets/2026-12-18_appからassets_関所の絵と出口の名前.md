# 関所（天狗の試験）の背景の絵と、町8 の出口の名前

| 項目 | |
|---|---|
| 状態 | 受けた |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-assets |
| 出した日 | 2026-12-18 |
| 受けた日 | 2026-12-19 |
| 済んだ日 | |
| PR | |

## 頼みたいこと

関所（天狗の試験、`/gate/n5`）を作りました（形は [ゲームと学び方.md](../../ゲームと学び方.md) の「関所」）。天狗が話す場面の背景は、今は手で描いた赤い鳥居の線画です。次の 2 つをお願いします。

1. **峠の頂上の大鳥居の絵**：町8（`n5-pass`）の地図から、頂上の赤い大鳥居を正面から見た静止画を 1 枚。
   - 置き場：`apps/web/public/scenes/pass-gate.jpg`（今ある `scenes/village.jpg` と同じ扱い）
   - 縦長の画面で使う。鳥居が上半分に入り、下半分は空か雲海（天狗と吹き出しが重なる）。1080×1920 前後、JPEG で 250 KB 以下（[軽さと品質.md](../../軽さと品質.md)）
   - 町8 の色と光（高山の澄んだ空と雲海）のまま。人物・文字は入れない
2. **出口の名前をそろえる**：`apps/web/public/world/n5-pass/region.json` の `exit` が「To the Spring Barrier / The Spring Barrier」ですが、[世界観.md](../../世界観.md) は「春の関所（Spring Gate）」です。画面では今「The Spring Gate」と出しているので、region.json も Spring Gate にそろえてください（地図のスクリプト `tools/world/` から作り直す）。

絵が入ったら、nihongo-app が `tengu-scene.tsx` の背景を差し替えます。
