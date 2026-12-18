# 河童の Short v3 の仕上げ

2026-12-18 の制作記録。完成動画は Git に入れません。編集用の作業ディレクトリを Git の外に作ります。Linux と Python 3.10、Noto Sans CJK Black、Pillow、NumPy、SciPy、imageio-ffmpeg を使います。

1. [素材担当の引き渡し](https://github.com/s1300105/nihongo-school/pull/120) にある市場の MP4 と追跡 CSV を各2本、作業ディレクトリに置きます。
2. [音声と口形の引き渡し](https://github.com/s1300105/nihongo-school/pull/106) の shorts-v3-voice.zip を同じ場所で展開します。どちらも下書き Release を読める共同作業者用です。
3. 制作環境の既存の v2 用音楽・効果音生成スクリプト `kappa/3d/shorts/make_audio.py` を同じ場所に用意します。音声の再合成は不要です。
4. 作業ディレクトリで次を実行します。SCRIPT は、このファイルと同じ場所の finish_v3.py の絶対パスです。

```sh
python3 "$SCRIPT" arigatou
python3 "$SCRIPT" sumimasen
```

出力は kappa_arigatou_short_v3.mp4（19秒）と kappa_sumimasen_short_v3.mp4（20秒）。2026-12-18 に全570・600コマを復号し、両方とも1080×1920、30 fps、音声は −15 LUFS と確認。素材と同じフレーム番号で、寄りと水滴の座標を合わせています。
