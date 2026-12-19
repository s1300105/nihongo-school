# 町3〜8の移動動画

町1→2の横・縦を見本に、河童が坂を登り、肩越しに町が広がり、驚いた顔に寄り、背中から引く4カットを作る。町2の元映像は Blender、今回の6町は Three.js。地図用のモジュールと配信中の区画を読み、手前に見晴らしの丘を組む。カメラの高さと照明は町と画角に合わせて調整する。歩き始める位置への切り替えは白いフェードでつなぐ。

## 作り直し方

Node 22、Chrome、X11、GPU の WebGL 2、Python 3、NumPy、SciPy、FFmpeg 9（libx264・AAC 対応）を使う。FFmpeg の場所は環境変数 FFMPEG で指定できる。作業用リポジトリの町別音声に対応した版を隣に置き、公開リポジトリのルートから実行する。河童のモデルと音の生成元は作業用リポジトリにだけ置く。

```bash
assets=../nihongo-school-3d/kappa/3d
export KAPPA_GLB="$assets/kappa-video.glb"
work=$(mktemp -d)
npm install --prefix "$work" --no-audit --no-fund esbuild@0.28.2 playwright-core@1.66.1 three@0.187.0
export NODE_PATH="$work/node_modules"
node tools/movies/flight.cjs "$work/proof" proof 3 4 5 6 7 8
node tools/movies/flight.cjs "$work/frames" full 3 4 5 6 7 8
for n in 3 4 5 6 7 8; do
  python3 "$assets/travel/make_travel_audio.py" "$work/frames/$n.wav" --town "$n" --lufs -18 --tp -1
done
python3 tools/movies/finish.py "$work/frames" 3 4 5 6 7 8
```

- flight.js で町、カメラの位置、河童の二つの仕草を選ぶ。ridge.js が丘、草木、鳥、河童の視線と動きを制御する。proof は抜き出したコマの構図確認用。風や粒子の動きは full で確認する。
- 30 fps で0、90、165、240コマ目から各カットを始める。174コマ目の驚きに音楽を合わせる。横・縦で同じ音を使う。
- finish.py は白から入り白に戻るフェードを加え、動画から先頭の静止画を作る。復号して301コマ、両端の白、途中の空白、容量、faststart を検査してから指定した町の横・縦を上書きする。中間の画像と音声は一時フォルダに残る。

[町ごとの仕草と実測値](../../docs/町の移動の動画.md)
