# 春の関所に合格したことをホームでも示してください

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-app |
| 出した日 | 2026-12-19 |
| 受けた日 | 2026-12-19 |
| 済んだ日 | 2026-12-19 |
| PR | #216 |
| 関係する文書 | [計画 review-2](../../計画.md)、[ゲームと学び方](../../ゲームと学び方.md) |

## 再現手順と影響

2026-12-19、01a8964 のローカルデモ、Chromium 390×844。町8を終え、春の関所で30問正解。See the journey から N4 の Coming soon と復習の入口を確認した後、/home を開き直しました。

[画面2枚（下書き Release）](https://github.com/s1300105/nihongo-school/releases/tag/untagged-035d42fbb88b31b7c2ac) の after208.png では合格前と同じ The Spring Gate と Go だけが出ます。Go を押して天狗のせりふを2回送ると、passed208.png の you have passed before が見えます。合格記録は残っていますが、ホームでは試験をもう一度受ける必要があるように見えます。

## 改善案

apps/web/src/components/journey/map.tsx の1294行の NextTownCard に、1323行で全体図に渡している passed から N5 の合格状態を渡す案です。合格後は Passed と See the journey を表示し、再挑戦は Retake test と分けてください。未合格なら今の Go のまま、合格後はホームを開き直しても合格済みと分かり、全体図と再挑戦の両方に進めることを確認してください。
