# N4 の夕方・夜・雨の見え方（2026-12-23）

全8町・各9地点で、河童の下半身と左右の背景の明暗差を比べた。比較用に [N5 と同じ測り方](night-n5.md) を使い、通常表示と RGB 40% で確認。375×667、Chrome Vulkan、RTX 3090、high。端末のバックライトを下げた実機試験はしていない。

町4の「嵐のあと」を含め、現行の全8町で `region.json` の `weather` は null。降雨時は別の試験として、作業用コピーだけでこの値を `"rain"` にして撮った。時間を固定した46コマ目（雨が強い時間帯）で、天気以外の設定は同じ。現行の雨の実測とは区別し、配信する町の天気は変えていない。

## 再測定

```sh
out=$(mktemp -d)
cp -R apps/web/public/world "$out/world"
python3 - "$out/world" <<'PYTHON'
import json
import sys
from pathlib import Path

for path in Path(sys.argv[1]).glob("n4-*/region.json"):
    region = json.loads(path.read_text())
    assert region["weather"] is None
    region["weather"] = "rain"
    path.write_text(json.dumps(region, ensure_ascii=False, separators=(",", ":")))
PYTHON
node tools/world/compare.cjs --n4-scan apps/web/public/world "$out/current" --mobile --markers --vulkan
node tools/world/compare.cjs --n4-scan "$out/world" "$out/rain" --mobile --markers --vulkan
python3 tools/world/edge_contrast.py "$out/current/before"
python3 tools/world/edge_contrast.py "$out/rain/before"
```

## 9地点の平均と最小

| 町 | 現行平均 | 現行最小 | 雨平均 | 雨最小 | 9番目の場所 | 現行 | 雨 |
|---|---:|---:|---:|---:|---|---:|---:|
| 1 Harbor Town | 39.36 | 29.97 | 39.61 | 30.28 | The pier at noon | 34.88 | 35.15 |
| 2 Beach Teahouse | 30.08 | 26.03 | 30.12 | 26.14 | The beach at evening | 27.47 | 27.51 |
| 3 Old Mansion Lane | 32.86 | 26.09 | 32.88 | 26.11 | The mansion at night | 26.09 | 26.11 |
| 4 Lighthouse Cape | 46.48 | 41.94 | 46.50 | 41.95 | After the storm | 52.81 | 52.81 |
| 5 Island Village | 40.46 | 22.49 | 40.33 | 22.43 | The port at dusk | 35.24 | 35.09 |
| 6 Summer Festival | 29.68 | 27.72 | 29.86 | 27.87 | Festival night | 29.31 | 29.49 |
| 7 Post Town | 34.47 | 32.64 | 34.44 | 32.60 | The starry night | 36.36 | 36.31 |
| 8 Dream Pass | 36.95 | 32.72 | 36.95 | 32.66 | The summer's end | 39.77 | 39.77 |

現行の最大値は 213 回・421,224 三角形・1,541,928 バイト。

雨の試験の最大値は 213 回・421,224 三角形・1,541,928 バイト。

## 結論

最小はどちらも町5の3番目「The stone steps」（現行22.49、雨22.43）。石段の上でも頬と手の明るさが残る。町3の夜の屋敷や町6の祭りでも、手と石畳や道との境目が読み取れた。可視画素の割合は両条件とも最低98.74%以上。雨粒で一時的に重なることはあるが、この時点で明かりを足す必要は見つからなかった。夏の夕空、夜の色と町の天気を保ち、配信素材の変更は0バイト。歩行中の全コマや実機のすべての輝度を保証するものではない。
