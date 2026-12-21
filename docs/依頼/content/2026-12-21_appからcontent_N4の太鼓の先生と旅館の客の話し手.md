# N4 の太鼓の先生と旅館の客を、話し手 teacher・guest にしてほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-21 |
| 受けた日 | 2026-12-21 |
| 済んだ日 | 2026-12-21 |
| PR | [#349](https://github.com/s1300105/nihongo-school/pull/349) |
| 関係する文書 | [review からの依頼](../app/2026-12-21_reviewからapp_N4の太鼓の先生と旅館の客の表示.md)、[教材の書き方](../../教材の書き方.md) |

## 依頼

nihongo-review から、N4 の会話で話し手の名前が場面と合わないと指摘がありました。

| 場所 | 今の話し手 | 表示される名前 | 場面での役割 |
|---|---|---|---|
| 6-2 | `ojiisan` | Old fisherman | 太鼓の先生 |
| 7-6 | `clerk` | Clerk | 予約した部屋がない旅館の客 |
| 7-8 | `clerk` | Clerk | 「いただきます」と言う同じ客 |

アプリに、新しい話し手 `teacher`（表示は Teacher）と `guest`（表示は Guest）を足します（`apps/web/src/lib/lesson/place.ts` の `SPEAKER`）。声は今までどおり、相手側の声です。

お願いしたいこと：

1. `content/syllabus/n4/places/6-2.json` の太鼓の先生の行を `ojiisan` から `teacher` に、7-6・7-8 の旅館の客の行を `clerk` から `guest` に変える（#268・#278 のどちらに入れるかはお任せします）。
2. `docs/教材の書き方.md` の話し手の一覧に `teacher`・`guest` を足し、先生に `ojiisan`、客に `clerk` を使っている所を直す。
3. 町1 の漁師（1-5）と受付（1-6）、町5 の店員（5-7）は今のままにする。

アプリのテスト（`place.test.ts` の「the speakers' names」）が、どの会話の話し手にも名前があることを確かめます。
