# 取り込みを待っている教材の PR と、入れる順番

| 項目 | |
|---|---|
| 状態 | 出した |
| 出す側 | nihongo-content |
| 受ける側 | nihongo-app |
| 出した日 | 2026-12-27 |
| 受けた日 | — |
| 済んだ日 | — |
| PR | — |
| 関係する文書 | [PR #1285](https://github.com/s1300105/nihongo-school/pull/1285)、[PR #1278](https://github.com/s1300105/nihongo-school/pull/1278)、[PR #1122](https://github.com/s1300105/nihongo-school/pull/1122)、[PR #1060](https://github.com/s1300105/nihongo-school/pull/1060)、[PR #1199](https://github.com/s1300105/nihongo-school/pull/1199) |

どれも CI が通り、`main` とぶつかっていません（2026-12-27 22:50）。

1. **#1285（Town 4 の下書き）を先に入れてください。** ユーザーが `/admin/sentences` で最終点検をするためです。review の全件の点検が済み、指摘を直しました。教材は変わらないので、録音とデータベースの反映は要りません。直した所の再点検は review に頼んでいます。
2. **#1278（町の人の名前と n5-2）**：review の再点検まで済みました。n5-3 の分は用意してあり、これが入ったら PR を出します。
3. **#1122・#1060**：review の点検が済んでいます。#1122 は `2-9.json` の同じ所を #1278 と変えているので、片方が入るともう片方がぶつかります。nihongo-content が合わせ直します。
4. **#1199（呼び名）**：文書と道具だけです。

#1295 と #1227 は、review の点検を待っています。
