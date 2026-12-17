# 語彙・漢字・文法のレベル表の出典

`vocab.csv`、`kanji.csv`、`grammar.csv` は、次の公開データから `worker/tools/build_level_data.py` で作ったものです。
JLPT（日本語能力試験）は2010年以降、公式の語彙・文法リストを公開していません。下のレベルは、旧試験の出題基準などをもとにした**目安**です。

| ファイル | 中身 | 出典 | ライセンス |
|---|---|---|---|
| `vocab.csv` の語とレベル（N5〜N1）、英語の意味 | 約8,300語 | Jonathan Waller「JLPT Resources」（tanos.co.uk、現在は閉鎖）。stephenmk「yomitan-jlpt-vocab」が表記を整え、JMdict の番号を付けたもの（`original_data`） | Waller のデータ：CC BY。stephenmk の整理版：CC BY-SA 4.0 |
| `vocab.csv` の品詞、よく使う語の印（common）、新聞での頻度の目安、別の書き方 | — | JMdict（Electronic Dictionary Research and Development Group） | CC BY-SA 4.0（EDRDG ライセンス） |
| `kanji.csv` | 漢字ごとの JLPT レベル（約2,200字） | Jonathan Waller「JLPT Resources」（Bluskyo「JLPT_Vocabulary」が CSV にしたもの） | CC BY |
| `supplement.csv`（`vocab.csv` に反映） | 基本のあいさつ表現など約20語 | このサービスで追加（下の説明） | このリポジトリのデータ |
| `grammar.csv` | 文法項目（N5〜N2、約300項目） | Wikibooks「JLPT Guide」の N5〜N2 Grammar のページ | CC BY-SA 4.0 |

## このサービスで手を加えたところ

- **同じ語の別の書き方は、いちばん易しいレベルにそろえる。** Waller のリストは書き方ごとにレベルが付いていて、「ありがとう」はN3、「有難う」はN1のように食い違うことがある。JMdict で同じ語（同じ番号）とわかるものは、いちばん易しいレベルにそろえている。
- **基本のあいさつは `supplement.csv` でN5に置く。** Waller のN5リストには「ありがとう」「こんにちは」「はじめまして」などのあいさつ表現が入っていない（N3やN2になっている）。入門の最初に必ず扱う表現なので、このサービスの判断でN5（「ございます」はN4）に置いている。公開データではなく、こちらで決めたもの。増やすときはこのファイルに足して作り直す。

## 守ること

- サービスの画面にこれらのデータを表示するときは、出典を表示する（「語彙・文法のレベル：Jonathan Waller の JLPT Resources、JMdict（EDRDG）、Wikibooks JLPT Guide をもとに作成」）。単語の画面（`apps/web/src/app/(student)/vocabulary/search.tsx`）に表示している。
- これらを加工したデータを外に配布する場合は、CC BY-SA 4.0 で配布する。
- 頻度の目安（`frequency_rank`）は、JMdict の nf タグ（新聞の頻度順で500語ずつの区切り）から計算した概数。
- 日本語教育語彙表（JEV）など、再配布できないデータはここに置かない（`data/private/` に置いて、コミットしない）。

## 作り直し方

```bash
python worker/tools/build_level_data.py \
  --waller-vocab yomitan-jlpt-vocab/original_data \
  --waller-kanji JLPT_Vocabulary/data/kanji/results/JLPT_kanji_ALL.csv \
  --jmdict JMdict_e.gz \
  --grammar wikibooks/   # JLPT Guide/JLPT N5〜N2 Grammar の wikitext を n5.txt〜n2.txt として保存したもの
```
