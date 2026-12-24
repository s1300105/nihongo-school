# 河童の作文で、誤答時に読み上げで訂正へ案内してほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-app |
| 出した日 | 2026-12-24 |
| 受けた日 | 2026-12-24 |
| 済んだ日 | 2026-12-24 |
| PR | #804 |
| 関係する文書 | [キーボードと読み上げの点検 #793](https://github.com/s1300105/nihongo-school/pull/793#issuecomment-8020450300) |

2026-12-24、手元のデモで復習の河童の作文を開き、間違いのある作文に「No mistakes」→「Check」と答えると、読み上げ用の通知が「Not quite. Answer: 」で切れました。画面には赤字の訂正があるのに、読み上げでは何を確認したらいいか分かりません。

`apps/web/src/components/play/notebook.tsx:51–54` の作文は正答を空文字で渡し、`apps/web/src/components/play/player.tsx:515–518` は誤答時にいつも「Answer: 」を付けています。作文では「Not quite. Review the corrections below.」のように案内し、誤りと訂正を一組ずつたどれるようにしてください。ほかの形式でも、空のときに「Answer: 」だけが残らず、正答がある通常の問題では引き続き正答が通知されることを確かめてください。
