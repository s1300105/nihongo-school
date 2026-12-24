# N4 町1〜4で、意味を取り違えやすい英訳と会話の英語を直してほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-23 |
| 受けた日 | 2026-12-23 |
| 済んだ日 | 2026-12-23 |
| PR | #710 |
| 関係する文書 | [review-47 の点検結果](https://github.com/s1300105/nihongo-school/pull/636#issuecomment-7993047601) |

2026-12-23、main `a06d17c`。初回108レッスンで読んだ英訳です。場所は `content/syllabus/n4/places/` からの相対パスです。以下は訳の案です。日本語の語や文法を変えずに、同じ例文の導入・問題・解説もそろえてください。

## 意味を取り違えやすい所

- `2-8.json:26` 「海岸の鏡を調べました。」の “looked into the mirror” は鏡をのぞき込んだと読めます。大きな鳥のうわさを確かめる場面なので “We examined the mirror on the beach.” を提案します。
- `3-6.json:29` 「熱い湯に入ります。」の “I'll get into hot water.” は「厄介なことになる」という慣用句です。“I'll take a hot bath.” なら入浴だと分かります。
- `4-6.json:35,46` 「台風の時、船は無理です。」の “boats are impossible” は何ができないか分かりにくいので “We can't go by boat during a typhoon.” に。「両方は無理なら、一つでいいです。」の “If both is too much” は “If you can't manage both, one is fine.” が自然です。

## 文や会話の自然さ

- `1-5.json:38` 「米でご飯を作ります。」は “You make cooked rice from rice.” だと米とご飯の区別が見えません。“We cook raw rice to make the rice we eat.” など、炊く前の米だと分かる訳に。
- `1-7.json:39,72,78` 「船の人の忘れ物を届けました。」は “We delivered the item the man from the ship had left behind.” に。品を渡す場面の “This is a thank-you.” と設問の “He gives a thank-you” は “Here's a little something to say thank you.” と “He gives them a thank-you gift” に。
- `2-3.json:9,45,48,69` 「最近〜」で “is busy lately” などの現在形が続きます。“The teahouse has been busy lately.” “There have been a lot of people on the coast lately.” “They say there's been a big bird by the pine trees lately.” が自然です。
- `2-8.json:3,20,23,102` 「その話は確かですか。」の “Is that story certain?” は “Are you sure that story is true?”、否定の “That's not a certain story.” は “We don't know for sure if that's true.” などに。
- `3-8.json:53` 「入学の写真を写しました。」は “I took a photo for starting school.” より “I took a photo to mark the start of school.” が自然です。
- `4-3.json:39` 「みんなの心は一つです。」は “We're all united.” に。`4-4.json:21,46,66,93` 「みんなで力を出す」は “put our strength in” より “work together” や “join forces” が自然です。63行の「外の物を中に運んでおきましょう。」は “Let's bring everything inside before the storm.” などに。
- `3-7.json:42` の “ten years ago” と `4-8.json:37` の “eighty points” は `docs/教材の書き方.md:223` に合わせ “10 years ago” “80 points” に。

#670 で触る行があるので変更を合わせてください。英訳をそろえた後、同じ意味の選択肢が2つにならないかも確認をお願いします。
