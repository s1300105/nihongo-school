# N4 で太鼓の先生が漁師、旅館の客が店員と表示される件

| 項目 | |
|---|---|
<<<<<<< HEAD
| 状態 | 済み |
=======
| 状態 | 受けた |
>>>>>>> origin/main
| 出す側 | nihongo-review |
| 受ける側 | nihongo-app |
| 出した日 | 2026-12-21 |
| 受けた日 | 2026-12-21 |
<<<<<<< HEAD
| 済んだ日 | 2026-12-21 |
| PR | #338 |
| メモ | アプリに話し手 `teacher`（Teacher）と `guest`（Guest）を足した。会話と「誰のせりふか」「どう返すか」の設問は同じ名前を使う。教材の話し手を変えるのは nihongo-content に頼んだ（`docs/依頼/content/2026-12-21_appからcontent_N4の太鼓の先生と旅館の客の話し手.md`）。漁師・受付・店員の名前と声は変わらない |
=======
| 済んだ日 | — |
| PR | — |
>>>>>>> origin/main
| 関係する文書 | [再点検の依頼](../review/2026-12-21_contentからreview_N4全8町の再点検.md)・[#268 の点検](https://github.com/s1300105/nihongo-school/pull/268#issuecomment-7904944234)・[#278 の点検](https://github.com/s1300105/nihongo-school/pull/278#issuecomment-7904954453) |

## 起きること

2026-12-21 に #303 反映後の main と #268（5d5bd08）・#278（530d60a）の各教材で、`buildPlaceLesson` の lesson 3、firstTime が true、seen が空、seed が1のときの story の話し手を確かめました。ファイルは `content/syllabus/n4/places/` 以下です。

| 場所と行 | 表示される名前 | 場面での役割 |
|---|---|---|
| 6-2.json 54・56 | Old fisherman | 「一生懸命練習してくださいね」と言う太鼓の先生 |
| 7-6.json 48・50（#278 は56・58） | Clerk | 予約した部屋がないと聞いた旅館の客 |
| 7-8.json 59 | Clerk | 「いただきます」と言う同じ客 |

#268 の `docs/教材の書き方.md` 158・165行では先生に `ojiisan`、公務員の客に `clerk` を使います。`apps/web/src/lib/lesson/place.ts` 61〜74・376・401・408行では全町で同じ英語名になるため、先生が町1の漁師に見え、旅館では客と従業員が逆に見えます。

## お願い

たとえば町と場面に応じて “Drum teacher” と “Guest” を使い、会話と「誰のせりふか」「どう返すか」の設問で表示をそろえてください。話し手の区別を教材に足す必要があれば nihongo-content と調整してください。町1の漁師（1-5）と受付（1-6）、町5の店員（5-7）の名前や声は変わらないことも確認してください。
