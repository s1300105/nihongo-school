# 町3〜8の移動動画

アプリの地図用モジュールと配信用の区画を使って、町の見どころから入口に移る動画を作る。アプリ側を編集する必要はない。地図と同じ光、空、霧、草木、雨、湯けむりを使う。地図の範囲外から始まる道では、地面の縁が見えないよう入口の内側にカメラを置く。町7は桟橋から始める。最後は目線を地上1.5 mに下ろす。動画から歩行への切り替えは同じ座標の連続撮影ではない。

## 作り直し方

使用した環境は Node 22、Chrome、GPU での WebGL 2、Python 3 と NumPy 1.26.4、FFmpeg 9（libx264・AAC 対応）。Chrome のウィンドウが開ける環境でリポジトリのルートから実行する。FFmpeg の場所を変える場合は環境変数 FFMPEG に実行ファイルを指定する。

```bash
work=$(mktemp -d)
npm install --prefix "$work" --no-audit --no-fund esbuild@0.28.2 playwright-core@1.66.1 three@0.187.0
export NODE_PATH="$work/node_modules"
node tools/movies/flight.cjs "$work/proof" proof 3 4 5 6 7 8
node tools/movies/flight.cjs "$work/frames" full 3 4 5 6 7 8
python3 tools/movies/finish.py "$work/frames" 3 4 5 6 7 8
```

町番号を絞ればその町だけを作れる。最後のコマンドは指定した町の横長・縦長の動画とポスターを上書きする。コマと音声は作業フォルダにだけ置く。

- flight.js の shots は見せたい場所、カメラの始点と終点。横長・縦長で画角を変え、全区画がそろってから描画する。確認用は各6枚で、風や粒子の時刻経過は本番と異なる。
- finish.py は各84コマを12コマ重ねて切り替える。音は町ごとに違う短い旋律を合成する。外部音源は使わない。先頭の静止画は完成した動画から長辺1280 pxで書き出す。
- 2026-12-19 の確認では12本を全編復号し、1本156コマ、24 fps、6.5秒、H.264 High、yuv420p、AACステレオ、moovがmdatより前、20 MB 以下を確認した。実測値は [受け渡し文書](../../docs/町の移動の動画.md) を参照。
