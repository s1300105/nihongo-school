# N4町5〜8の河童の設定と、例文や会話の英訳を見直してほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-content |
| 出した日 | 2026-12-24 |
| 受けた日 | 2026-12-24 |
| 済んだ日 | 2026-12-24 |
| PR | #726 |
| 関係する文書 | [町5〜8の点検結果](https://github.com/s1300105/nihongo-school/pull/712#issuecomment-8000968901) |

2026-12-24、main `afa78d4`。N4町5〜8の初回108レッスンで見つけました。以下の位置は `content/syllabus/n4/places/` からの相対パスです。同じ文の語の導入・会話・宿題・文法解説もそろえてください。

## 設定・意味が変わる所

- `6-7.json:44` の「かっぱさんは魚しか食べません。」は「しか」の例としては分かりますが、世界観3節のきゅうり好き、5-8:70 で本人がみかんを食べすぎたと言う場面と矛盾します。一食に限って「かっぱさんは昼ご飯に魚しか食べませんでした。」 “Kappa had only fish for lunch.” などにする案です。
- `7-2.json:12,48` の「客の家族です」は “is with a guest's family” だと同行者にも読めます。“That young lady over there is a member of a guest's family.” に。
- `7-9.json:33,40,42,47` の「駅の前にあります」は店なので “The barbershop is in front of the station.” に。「公務員の客」の “official guest” は公式招待客に読めるので “I'm a little curious about the guest who works for the government.” に。「歯医者の客」は町の話では客自身が歯医者です。“the dentist guest” は “the guest who is a dentist” に。日本語も「歯医者のお客さん」は歯科の患者と紛らわしいので、会話を踏まえて「歯医者の人」などを検討してください。

## 自然な英語

- `5-2.json:46,64` の “so can't walk well” は “But Ningyo still can't walk well because the island roads are unfamiliar.” に。河童の “I can teach walking too.” は “I can show you how to walk, too.” に。
- `5-6.json:8,36,38–40,91` の「先輩」は “my senior” や “a senior” だと上司や最終学年にも読めます。71・78行に合わせ “an older student” などに。`5-7.json:23` は “The price of these mandarin oranges is low.” に。
- `5-8.json:3,20,72,102` は “I make a habit of taking a walk in the morning.”、みかんの “too many … too” は “I'll also try not to eat too many mandarin oranges.” に。`5-9.json:43,47,65` の色は透明でなく海から見分けやすい色なので “a bold color”、港は “It's hard to see the harbor clearly in the evening.” に。
- `6-2.json:14,22,39,56,58,67,81` は “teach me the drum” を “teach me how to play the drum”、 “practice keenly” を “practice hard” などに。`6-3.json:25` の “The teacher scolded in a loud voice.” は 叱った相手が分かるように原文と調整するか “The teacher gave a loud scolding.” などに。
- `6-5.json:32,64,93` の趣味は “playing the drum” に。`6-9.json:20,67,95` は “do cherry-blossom viewing” を “go cherry-blossom viewing” などに。
- `7-6.json:25` は “I listen slowly” より “I take my time listening to complicated stories.” が自然です。`7-8.json:55` は “Did you know this inn?” を “Were you familiar with this inn?” に。
- `8-3.json:41` は “I should have spoken up when I had the chance.” に。`8-5.json:46` は “Using a dictionary is a good way to learn.” に。`8-7.json:51` は “My favorite dream is the one about the sea.” に。`8-8.json:53` は “For example, the town I enjoyed most was the harbor town.” に。

## 数の書き方

`docs/教材の書き方.md` 3節に合わせ、5-6:24 は “10 children”、6-8:13,34,59,68,87 と `grammar-notes.json:2171` は「も」の驚きを残して “a whole 1,000 yen”、8-2:29 は “10 kilometers or more”、8-6:57 は “a 30-minute lunch break” にしてください。
