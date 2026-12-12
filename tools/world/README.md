# 旅の地図の箱庭（3D）

Home の地図の3Dの箱庭を、Blender で作るスクリプトです（`docs/旅の構成.md`）。

| ファイル | 中身 |
|---|---|
| `n5.json` | N5 の地方の配置（道・川・池・町・場所）。座標はメートル（x は左右、z は手前、河童の背丈が1） |
| `build.py` | 配置を読んで箱庭を組み立て、`.glb` と、道の座標（`-path.json`）を書き出す |
| `build.sh` | `build.py` を走らせ、できた `.glb` を圧縮して `apps/web/public/world/` に置く |

```bash
pip install bpy
```

```bash
BPY_PYTHON=path/to/python tools/world/build.sh n5
```

- Blender で組み立てたあと、gltf-transform で圧縮（meshopt）する。18MB ほどが 2.6MB ほどになる。アプリは three.js の MeshoptDecoder で読む。
- 2つ目の引数に `preview.png` を付けると、Cycles で確認用の画像も描く。
- 画面は `apps/web/src/components/journey/map.tsx`（three.js）。道の座標の上を河童が歩く。
- 配置を変えたら作り直して、`.glb` と `-path.json` を両方コミットする。

## 質感（瓦・木目・漆喰・茅葺き・石・紙・布）

- 模様は画像ファイルを持たず、アプリが読み込み時にコードで描く（`apps/web/src/components/journey/surfaces.ts`）。濃淡・凹凸（法線マップ）・瓦のつやを、材質の名前ごとに貼る。
- そのため `build.py` は、質感を貼る材質の面にだけ、メートル単位のUV座標を書く（`UV_KIND`）。屋根は u が軒に沿い、v が勾配に沿うので、瓦の列と茅の筋が勾配に沿って流れる。木は面の長い向きに木目が走る。
- UV は面ごとに `UV_STEP`（2.4m）単位でずらして小さくし、`UV_SPAN`（48m）で割って 0〜1 に収める。圧縮は16ビット。模様の大きさ（メートル）はどれも 2.4 を割り切る値にすること。`UV_SPAN` は `surfaces.ts` と揃える。
- 新しい材質に質感を付けるときは、`build.py` の `UV_KIND` と `surfaces.ts` の `BY_MATERIAL` の両方に足す。
