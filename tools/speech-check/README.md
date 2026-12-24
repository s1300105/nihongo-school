# 録音の点検（tools/speech-check）

教材の録音（Storage の `speech`）を機械で聞き、読み・高低（アクセント）・音切れ・間・音量の怪しい物を探し、直しの候補を作って選びます。担当は nihongo-app。

| ファイル | 中身 |
|---|---|
| `check.py` | 録音を聞く。2 つのモデル（kana-whisper と、ひらがなの CTC）の聞き取りと、拍ごとの高さを書き出す。良し悪しは決めない |
| `second.py` | 別の 2 つのモデル（ReazonSpeech k2・SenseVoice）で読みを確かめる。漢字まじりで書き、間違え方が `check.py` と違うので、2 回目の点検に使う |
| `accent.py` | 期待する読みとアクセント。辞書が間違えやすい語は `WORDS`・`NAMES`・`BY_HAND` に足す |
| `judge.py` | `check.py` の結果から、怪しい所とその大きさを出す |
| `fix.py` | 怪しい録音の直しの候補を Azure で作る（漢字で読ませる、読みとアクセントを指定する など） |
| `choose.py` | 候補を聞いた結果から、元よりはっきりよい物だけを選ぶ |
| `merge_lists.py` | N5 と N4 の一覧を 1 つにまとめる |
| `run.json` | GitHub Actions（`.github/workflows/speech-check.yml`）への頼み方。`main` 以外のブランチで変えて push すると 14 台で走る |

## 流れ

1. 一覧を作る：`apps/web` で `pnpm exec tsx scripts/speech.ts --list …`
2. 聞く：`run.json` を変えて push する。`list` は聞く一覧（`speech` の中の場所）、`only`・`paths` は絞り込み、`quick` は Whisper を使わない早い点検、`second` は `second.py` での点検（30 分ほど）。全部で 5 時間ほど
3. 決める：成果物 `heard-N` を集めて `judge.py`
4. 直す：`fix.py` → 候補を聞く → `choose.py`
5. 置きかえる：`apps/web` で `scripts/speech-put.ts`。元の録音は `backup/<日付>/` に残り、`--undo` で戻せる。読ませ方は `scripts/speech-accents.json` に入り、次に `speech.ts` で作っても同じ録音になる

## 気をつけること

- 機械の聞き取りは、短い語や似た音（か・が、な・ま）で間違える。読みの間違いは、2 つのモデルがそろって違うと言ったときだけ疑う。
- `second.py` は漢字で書くので、漢字の読み違い（年が→ねんが、町の→ちょうの、辛い→つらい、大きい市→おおきいいち）には気づけない。かなを書く 2 つのモデルがそろって同じ別の読みを書いた録音は、`second.py` がよいと言っても 1 本ずつ見る。
- `fix.py` が読みを指定するときの読みは Open JTalk の読みで、教材の読みと違うことがある（表・辺・米・何の）。置きかえる前に、指定した読みの一覧を見る。
- 直しは置きかえる前に、もう一度 Whisper も使って聞く。漢字で読ませると、別の読みになることがある（一月 など）。
- 最後は人が `/admin/audio` で聞いて決める。人が「OK」とした録音は、機械が怪しいと言っても直さない。
