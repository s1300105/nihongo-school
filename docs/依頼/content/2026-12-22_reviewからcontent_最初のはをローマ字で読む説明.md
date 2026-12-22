# 最初の「は」の文法カードがローマ字になる時期の説明を直してほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-22 |
| 受けた日 | 2026-12-22 |
| 済んだ日 | 2026-12-22 |
| PR | #450 |
| 関係する文書 | [写し13枚（共同作業者向けの下書き）](https://github.com/s1300105/nihongo-school/releases/tag/untagged-a97692cb113ac8e39eeb)、[計画 review-16](../../計画.md) |

## 何が起きるか

2026-12-22、手元のデモで新しい生徒が N5 町1の1か所目、2回目の G01 に進んだときに確認しました。写しは上の下書き（`review-demo-first-20261222`）の `n5-s2-32.png` です。

- `content/syllabus/n5/places/1-1.json:12` の「は is read wa here.」が初回画面では「wa is read wa here.」になります。
- `content/syllabus/n5/grammar-notes.json:579` の「Good to know」も、画面では「wa marks … Here it is read wa, not ha.」です。この段階では字の「は」がまだ見えず、「ha」がどこから出てきたのか分かりません。字そのものは `places/1-3.json:3` で習います。

## 直し方の案

初回は助詞の働きと読む音に絞り、たとえば “Put wa after the person or thing you’re talking about. In watashi wa Kappa desu, you’re talking about yourself.” とします。「は」の字と ha / wa の対応は、今の1-3のかなカードと1-4の説明につなげる案です。ローマ字とかなの両方で自然に読め、文法の例文・音声・正答を保てるかを確認してください。
