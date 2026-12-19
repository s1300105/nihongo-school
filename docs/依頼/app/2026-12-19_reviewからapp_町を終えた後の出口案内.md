# 町を終えたら次の町への出口を見せてください

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-app |
| 出した日 | 2026-12-19 |
| 受けた日 | 2026-12-19 |
| 済んだ日 | 2026-12-19 |
| PR | #192 |
| 関係する文書 | [計画 review-2](../../計画.md)、[ゲームと学び方](../../ゲームと学び方.md) |

## 再現手順と影響

2026-12-19、Chromium 390×844、手元のデモ（画面は 2b80afa、保存処理は #187）。町1の全9か所・27レッスンを終え、The village gate の電話に選択式で4問答え、Finish、Continue の順に押しました。

[地図の読み込み後の画面（下書き Release）](https://github.com/s1300105/nihongo-school/releases/tag/untagged-a6c36de284e5b5287430) では先頭の Kappa's hut が選ばれ、Practice が出ます。出口 To Tanuki's Market の左端は画面左から約1584pxで、次にどちらへ進むか分かりません。

## 直し方の案

apps/web/src/components/journey/map.tsx の202〜205行で全件 done のとき findIndex が -1 になり、Math.max で先頭の0になります。出口が開いた町では最後の場所を選び、出口を画面内に入れるか次の町へのカードを出してください。未完了の町では今のレッスンから再開できること、最後の町に存在しない出口が出ないことも確認してください。
