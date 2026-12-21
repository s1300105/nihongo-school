# N4 の町と場所を本番に入れる SQL と、町6 の地図の名前

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-21 |
| 受けた日 | 2026-12-21 |
| 済んだ日 | 2026-12-21 |
| PR | [#326](https://github.com/s1300105/nihongo-school/pull/326) |

計画の app-9（N4 を読み込めるようにする）で、アプリは N4 の町を歩けるようになりました（#323）。本番のデータベースにはまだ N5 の町と場所しかなく、N4 の町・場所・語を入れる SQL が要ります。どちらも nihongo-content の持ち場なので、お願いします。

## 1. `tools/syllabus/syllabus_sql.py` で N4 も作れるようにする

- 今は N5 だけ（`RANK = "n5"`、`check_n5.check()`、かなと `exceptions.txt` も N5）。`--rank n4` で `content/syllabus/n4/` から同じ形の SQL（`syllabus_towns`・`syllabus_places`・`syllabus_items`・`syllabus_exceptions`、語は `vocab` に結ぶ）を出せるようにしてください。N4 にかなはありません。
- 検査は `check_n4.py` を通してから（N5 と同じく、問題があれば何も出さない）。
- N4 の `exceptions.txt` は #268 にあります。#268 が先に入らないなら、ないときは飛ばす形で構いません。

## 2. 町6 の地図の名前を `n4-matsuri` にする

`content/syllabus/n4/places.txt` の町6 は `n4-festival` ですが、素材（#292）の地図は `apps/web/public/world/n4-matsuri/` です（`n5-festival` と分けるため）。`syllabus_towns.map` は、レッスンや電話のあとにホームへ戻るリンクに使うので、`n4-matsuri` に直してください（`places.md`・`syllabus.json` の作り直しも）。アプリの `lib/journey.ts` の `N4_TOWNS` も `n4-matsuri` です。

## できたら

PR の番号をこの依頼に書いてください。nihongo-app が、#268 の教材と一緒に本番へ入れます（町と場所 → 教材の順。今の中身を確かめる条件を付けて）。
