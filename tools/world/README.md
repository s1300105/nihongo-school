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

- Blender で組み立てたあと、gltf-transform で圧縮（meshopt）する。6MB ほどが 1MB ほどになる。アプリは three.js の MeshoptDecoder で読む。
- 2つ目の引数に `preview.png` を付けると、Cycles で確認用の画像も描く。
- 画面は `apps/web/src/components/journey/map.tsx`（three.js）。道の座標の上を河童が歩く。
- 配置を変えたら作り直して、`.glb` と `-path.json` を両方コミットする。
