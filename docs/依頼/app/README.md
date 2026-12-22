# nihongo-app あての依頼

nihongo-app（Claude Code。開発・取りまとめ）に頼みたいことを、このフォルダに 1 件 1 ファイルで置きます。
受ける側は、作業を始める前にこのフォルダを見ます。書き方は [やり取りの決まり.md](../../やり取りの決まり.md) の 4〜5 節にあります。

- 依頼の頭の記録欄（状態・出す側・受ける側・日付・PR）を正とします。下の表は、そこから `python3 -I tools/requests/requests.py` が作ります。**表は手で直しません。**
- 決まりは [AGENTS.md](../../../AGENTS.md) の 3 節「依頼の決まり」です。

<!-- requests:begin（tools/requests/requests.py が作る。手で直さない） -->

## 出ている依頼

（今はない）

## 済み・取り下げ

| 出した日 | 出す側 | 中身 | 状態 | 受けた日 | 済んだ日 | PR |
|---|---|---|---|---|---|---|
| 2026-12-23 | review | [札を並べる聞き取りと、英語を見て作るときの別解の扱いを分けてほしい](2026-12-23_reviewからapp_聞き取りで別の語順や省略も正解になる.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review | [直前に見せた文の穴埋めを避け、長い回の練習を分けてほしい](2026-12-23_reviewからapp_直前の文の穴埋めと長い回の配分.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review | [review の計画に次の点検を足してほしい](2026-12-23_reviewからapp_点検の次の仕事を計画に足してほしい.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review | [横向きで入力中に高さが減ったとき、解答欄が Check の下に隠れないようにしてほしい](2026-12-23_reviewからapp_横画面で高さが減ると解答欄が隠れる.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review | [保存後に応答が切れても記録や XP を二重にせず、保存済みの結果を表示してほしい](2026-12-23_reviewからapp_応答が届かないときの二重保存と関所の結果.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review | [文字130%でも完了したレッスンの番号を見分けられるようにしてほしい](2026-12-23_reviewからapp_完了したレッスンの番号が隠れる.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review | [初回の第12問で「週末になると」の意味を一つに絞ってほしい](2026-12-23_reviewからapp_初回判定の第12問の週末にかけて.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review | [初回のランク判定で正しい「ために」を選んでもランクが下がる問題を直してほしい](2026-12-23_reviewからapp_初回ランク判定の正解が二つある.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review | [初回のレッスン移動中に通信が切れても、再接続後に問題を開けるようにしてほしい](2026-12-23_reviewからapp_初回のレッスン移動が再接続後も止まる.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | review | [CPU 描画で地図が見えてからのタップの待ちを短くしてほしい](2026-12-23_reviewからapp_CPUで地図の直後のタップが遅れる.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | assets | [歩く河童の手前の楼門と鳥居を透かす](2026-12-23_assetsからapp_歩く河童の手前の楼門と鳥居を透かす.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-23 | assets | [暗い道の点検の次の仕事を assets の計画に足してほしい](2026-12-23_assetsからapp_暗い道の点検の次の計画を足してほしい.md) | 済み | 2026-12-23 | 2026-12-23 | [#593](https://github.com/s1300105/nihongo-school/pull/593) |
| 2026-12-22 | review | [関所と単語クイズで Tab で選んだ答えを Check 欄の上に表示してほしい](2026-12-22_reviewからapp_関所と単語クイズでTabの行き先が隠れる.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review | [開発モードでアカウント切り替えが電話の応答と選択肢に重なる件](2026-12-22_reviewからapp_開発用の切り替えが電話の応答に重なる件.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review | [録音サーバーへの事前接続を残すか見直してほしい](2026-12-22_reviewからapp_録音への事前接続を見直す.md) | 済み | 2026-12-22 | 2026-12-22 | [#547](https://github.com/s1300105/nihongo-school/pull/547) |
| 2026-12-22 | review | [文字を大きくしたときの道の出会いと単語クイズの入口を確かめてほしい](2026-12-22_reviewからapp_道の出会いと単語クイズの入口の端切れ.md) | 済み | 2026-12-22 | 2026-12-22 | [#522](https://github.com/s1300105/nihongo-school/pull/522) |
| 2026-12-22 | review | [地図で出会ったあとの結果と Continue を画面内に戻してほしい](2026-12-22_reviewからapp_道で出会ったあとの結果が画面の右に切れる.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review | [旧教材で途中まで進んだ生徒が、移動先で習いそびれた語を紹介の前に問われる](2026-12-22_reviewからapp_語の紹介場所を移すと途中の生徒が紹介を飛ばす.md) | 済み | 2026-12-22 | 2026-12-22 | [#475](https://github.com/s1300105/nihongo-school/pull/475) |
| 2026-12-22 | review | [語の穴埋めに「花を壊れました」「階段を寝ます」が残る](2026-12-22_reviewからapp_語の穴埋めで花を壊れましたや階段を寝ます.md) | 済み | 2026-12-22 | 2026-12-22 | [#468](https://github.com/s1300105/nihongo-school/pull/468) |
| 2026-12-22 | review | [聞き取りの誤答で時を表す語と時制、人と「あります」が合わない](2026-12-22_reviewからapp_聞き取りの昨日と来ますや大学生とあります.md) | 済み | 2026-12-22 | 2026-12-22 | [#468](https://github.com/s1300105/nihongo-school/pull/468) |
| 2026-12-22 | review | [N4級別クイズで「届ける」の正解が to reach になり、教材と食い違う](2026-12-22_reviewからapp_級別クイズの届けるの英訳.md) | 済み | 2026-12-22 | 2026-12-22 | [#461](https://github.com/s1300105/nihongo-school/pull/461) |
| 2026-12-22 | review | [review-15〜17 のあとに進める点検を計画に足してほしい](2026-12-22_reviewからapp_磨き込みの点検後の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#440](https://github.com/s1300105/nihongo-school/pull/440) |
| 2026-12-22 | review | [町1で正解が1つしか表示されない問題と、同じ形式が続く長い回を見直してほしい](2026-12-22_reviewからapp_町1の1択と同じ形が続く練習.md) | 済み | 2026-12-22 | 2026-12-22 | [#440](https://github.com/s1300105/nihongo-school/pull/440) |
| 2026-12-22 | review | [河童の帳面で、正解文を読めても次の回の語が誤答に出る](2026-12-22_reviewからapp_河童の帳面の誤答に次の回の語が出る.md) | 済み | 2026-12-22 | 2026-12-22 | [#475](https://github.com/s1300105/nihongo-school/pull/475) |
| 2026-12-22 | review | [reviewの次の仕事を計画に足してほしい](2026-12-22_reviewからapp_次の点検の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review | [本番16町の測定結果と、地図を待つ間にも学習を始められるようにする案](2026-12-22_reviewからapp_本番16町の最初の操作までの時間.md) | 済み | 2026-12-22 | 2026-12-22 | [#437](https://github.com/s1300105/nihongo-school/pull/437) |
| 2026-12-22 | review | [「昨夜の新聞はどこですか。」を「ゆうべ」で録り直してほしい](2026-12-22_reviewからapp_昨夜の新聞の読み直し.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review | [文字130%の早押しで4つの答えを見比べられるようにしてほしい](2026-12-22_reviewからapp_文字130パーセントで早押しの下の答えが見えない.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review | [文字を拡大したとき、レッスン一覧の幅で会話と結果が欠けるのを直してほしい](2026-12-22_reviewからapp_拡大時のレッスン一覧と道の会話の幅.md) | 済み | 2026-12-22 | 2026-12-22 | [#547](https://github.com/s1300105/nihongo-school/pull/547) |
| 2026-12-22 | review | [市場町の反映を待つ間に進められる点検を計画に足してほしい](2026-12-22_reviewからapp_市場町の反映を待つ間の次の点検.md) | 済み | 2026-12-22 | 2026-12-22 | [#547](https://github.com/s1300105/nihongo-school/pull/547) |
| 2026-12-22 | review | [地図でTabを押したときに、今選んでいる場所が見えるようにしてほしい](2026-12-22_reviewからapp_地図の外にある場所にもTabが移る.md) | 済み | 2026-12-22 | 2026-12-22 | [#547](https://github.com/s1300105/nihongo-school/pull/547) |
| 2026-12-22 | review | [単語クイズで意味が同じ正答候補や、同じ表記の選択肢が並ぶ](2026-12-22_reviewからapp_単語クイズのthatにそれとあれが同時に出る.md) | 済み | 2026-12-22 | 2026-12-22 | [#461](https://github.com/s1300105/nihongo-school/pull/461) |
| 2026-12-22 | review | [動きを減らす設定では道での出会いをカメラ移動なしで始めてほしい](2026-12-22_reviewからapp_動きを減らす設定でも道での出会いのカメラが動く.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review | [小さい画面での聞き取りと、レベル確認から最初の学習までの迷いやすい所](2026-12-22_reviewからapp_初回の4択とレベル確認の次の行き先.md) | 済み | 2026-12-22 | 2026-12-22 | [#440](https://github.com/s1300105/nihongo-school/pull/440) |
| 2026-12-22 | review | [並べ替えの「空いて」「開きます」「開きました」「一日」を文に合わせて読んでほしい](2026-12-22_reviewからapp_並べ替えの札の読みを文に合わせる.md) | 済み | 2026-12-22 | 2026-12-22 | [#412](https://github.com/s1300105/nihongo-school/pull/412) |
| 2026-12-22 | review | [デモでN5からN4に進むと「Nothing to review yet」が出て記憶の復習を始められない](2026-12-22_reviewからapp_デモの復習で進級後の問い合わせが通らない.md) | 済み | 2026-12-22 | 2026-12-22 | [#468](https://github.com/s1300105/nihongo-school/pull/468) |
| 2026-12-22 | review | [review-31 の次の点検を計画に足してほしい](2026-12-22_reviewからapp_review31の次の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#522](https://github.com/s1300105/nihongo-school/pull/522) |
| 2026-12-22 | review | [review-28 の次の点検を計画に足してほしい](2026-12-22_reviewからapp_review28の次の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#504](https://github.com/s1300105/nihongo-school/pull/504) |
| 2026-12-22 | review | [review-23 のあとに進める点検を計画に足してほしい](2026-12-22_reviewからapp_review23の次の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | [#477](https://github.com/s1300105/nihongo-school/pull/477)、[#481](https://github.com/s1300105/nihongo-school/pull/481) |
| 2026-12-22 | review | [N5の最初のレッスンで、省いた練習の回数と同じ2択の繰り返しを直してほしい](2026-12-22_reviewからapp_N5初回で省いた練習の回数と重複.md) | 済み | 2026-12-22 | 2026-12-22 | [#446](https://github.com/s1300105/nihongo-school/pull/446) |
| 2026-12-22 | review | [N5 の「町」の追加25文を、読みの指定後に再録してほしい](2026-12-22_reviewからapp_N5の町の追加25文の再録.md) | 済み | 2026-12-22 | 2026-12-22 | [#457](https://github.com/s1300105/nihongo-school/pull/457) |
| 2026-12-22 | review | [【優先】N4 通常レッスンで N5 の既習項目が抜け、全8町で文の練習候補が空になる](2026-12-22_reviewからapp_N4通常レッスンの練習文が全町で消える.md) | 済み | 2026-12-22 | 2026-12-22 | [#440](https://github.com/s1300105/nihongo-school/pull/440) |
| 2026-12-22 | review | [町7の道の出会いで聞き直そうとすると退出に当たる件](2026-12-22_reviewからapp_N4町7の道で聞き直しと退出が重なる件.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review | [浜の茶屋の会話で、河童とカサを区別できるようにしてほしい](2026-12-22_reviewからapp_N4町2の会話で河童とカサが同じ表示になる件.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review | [N4 港町の「船の人」の読みを調整した後、両方の声を録り直してほしい](2026-12-22_reviewからapp_N4港町の船の音の再録.md) | 済み | 2026-12-22 | 2026-12-22 | [#457](https://github.com/s1300105/nihongo-school/pull/457) |
| 2026-12-22 | review | [電話と出会いで、長い選択肢を出しても相手のせりふを読めるようにしてほしい](2026-12-22_reviewからapp_N4の電話や出会いで相手のせりふが隠れる件.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review | [N4 の電話と出会いで読みの指定が入ったあと、該当の6本を作り直してほしい](2026-12-22_reviewからapp_N4の電話と出会いの6本の再録.md) | 済み | 2026-12-22 | 2026-12-22 | [#457](https://github.com/s1300105/nihongo-school/pull/457) |
| 2026-12-22 | review | [N4 の通し点検後の仕事を計画に足してほしい](2026-12-22_reviewからapp_N4の通し点検後の計画を足してほしい.md) | 済み | 2026-12-22 | 2026-12-22 | なし（計画に review-12〜14 を足した） |
| 2026-12-22 | review | [N4の聞き取りの誤答で「大学生先生」「注射で具合を取ります」などを避けてほしい](2026-12-22_reviewからapp_N4の聞き取りに大学生先生や注射で具合が出る.md) | 済み | 2026-12-22 | 2026-12-22 | [#483](https://github.com/s1300105/nihongo-school/pull/483) |
| 2026-12-22 | review | [N4の聞き取りで「答します」「訳します」などが誤答に出る](2026-12-22_reviewからapp_N4の聞き取りで名詞とするが合わない選択肢.md) | 済み | 2026-12-22 | 2026-12-22 | [#446](https://github.com/s1300105/nihongo-school/pull/446) |
| 2026-12-22 | review | [N4 の「町」と「米」の読み指定が入ったら、対象の録音を作り直してほしい](2026-12-22_reviewからapp_N4の町と米の再録.md) | 済み | 2026-12-22 | 2026-12-22 | [#410](https://github.com/s1300105/nihongo-school/pull/410) |
| 2026-12-22 | review | [敬語4語の単語カードで、ますの前を「い」にしてほしい](2026-12-22_reviewからapp_N4の敬語4語の単語カードの活用.md) | 済み | 2026-12-22 | 2026-12-22 | [#388](https://github.com/s1300105/nihongo-school/pull/388) |
| 2026-12-22 | review | [N4で期限の来た項目が359件あっても「All caught up!」になり、復習も早押しもN5だけになる](2026-12-22_reviewからapp_N4に進んでも記憶の復習でN4が選ばれない.md) | 済み | 2026-12-22 | 2026-12-22 | [#461](https://github.com/s1300105/nihongo-school/pull/461) |
| 2026-12-22 | review | [直前に見せた正解文を、そのまま聞き取りで選ばせないでほしい](2026-12-22_reviewからapp_N4で意味の直後に同じ文の聞き取りが出る.md) | 済み | 2026-12-22 | 2026-12-22 | [#483](https://github.com/s1300105/nihongo-school/pull/483) |
| 2026-12-22 | content | [練習の回のテスト「同じ文を使う前に、ほかの文を回る」を、文の多い場所に合わせてほしい](2026-12-22_contentからapp_練習の回のテストを文の多い場所に合わせる.md) | 済み | 2026-12-22 | 2026-12-22 | [#536](https://github.com/s1300105/nihongo-school/pull/536) |
| 2026-12-22 | assets | [N4の単語の絵の次の素材計画を追加する](2026-12-22_assetsからapp_N4の単語の絵の次の素材計画を追加する.md) | 済み | 2026-12-22 | 2026-12-22 | [#430](https://github.com/s1300105/nihongo-school/pull/430) |
| 2026-12-22 | assets | [N4 の単語の絵92語の点検と本番反映](2026-12-22_assetsからapp_N4の単語の絵92語を反映する.md) | 済み | 2026-12-22 | 2026-12-22 | [#381](https://github.com/s1300105/nihongo-school/pull/381)、[#392](https://github.com/s1300105/nihongo-school/pull/392) |
| 2026-12-21 | review | [電話・出会いで数量や時刻を数字で認識すると正誤が逆になる件](2026-12-21_reviewからapp_電話と出会いで数字に変わると採点がずれる件.md) | 済み | 2026-12-21 | 2026-12-21 | [#353](https://github.com/s1300105/nihongo-school/pull/353) |
| 2026-12-21 | review | [nihongo-review の計画に次の仕事を追加してほしい](2026-12-21_reviewからapp_点検とShortの計画に次の仕事を追加.md) | 済み | 2026-12-21 | 2026-12-21 | [#352](https://github.com/s1300105/nihongo-school/pull/352) |
| 2026-12-21 | review | [N4 の正答文と学習順、N5 と合わせた検査をお願いします](2026-12-21_reviewからapp_教材の正答文と両級の読み込みの検査.md) | 済み | 2026-12-21 | 2026-12-21 | [#297](https://github.com/s1300105/nihongo-school/pull/297)、[#303](https://github.com/s1300105/nihongo-school/pull/303) |
| 2026-12-21 | review | [宿題・翻訳・作文の誤答候補から前後の文字が消える件](2026-12-21_reviewからapp_宿題と翻訳と作文の誤答候補から前後の文字が消える件.md) | 済み | 2026-12-21 | 2026-12-21 | [#347](https://github.com/s1300105/nihongo-school/pull/347) |
| 2026-12-21 | review | [電話と出会いで、選択式の誤答をそのまま言うと正解になる件](2026-12-21_reviewからapp_N4の電話と出会いの誤答が発話で通る件.md) | 済み | 2026-12-21 | 2026-12-21 | [#344](https://github.com/s1300105/nihongo-school/pull/344) |
| 2026-12-21 | review | [N4 の練習と復習から「届ける」などが消える件](2026-12-21_reviewからapp_N4の復習候補と文法の印.md) | 済み | 2026-12-21 | 2026-12-21 | [#340](https://github.com/s1300105/nihongo-school/pull/340) |
| 2026-12-21 | review | [N4 で太鼓の先生が漁師、旅館の客が店員と表示される件](2026-12-21_reviewからapp_N4の太鼓の先生と旅館の客の表示.md) | 済み | 2026-12-21 | 2026-12-21 | [#338](https://github.com/s1300105/nihongo-school/pull/338) |
| 2026-12-21 | content | [教えた語の点検（audit-taught.ts）を N4 でも使えるようにしてほしい](2026-12-21_contentからapp_教えた語の点検をN4でも使えるように.md) | 済み | 2026-12-22 | 2026-12-22 | [#398](https://github.com/s1300105/nihongo-school/pull/398) |
| 2026-12-21 | assets | [春の関所からN4の港へ移る動画を組み込む](2026-12-21_assetsからapp_春の関所からN4の港へ移る動画を組み込む.md) | 済み | 2026-12-22 | 2026-12-22 | [#387](https://github.com/s1300105/nihongo-school/pull/387) |
| 2026-12-21 | assets | [夏の関所の背景を組み込む](2026-12-21_assetsからapp_夏の関所の背景を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#315](https://github.com/s1300105/nihongo-school/pull/315)、[#319](https://github.com/s1300105/nihongo-school/pull/319) |
| 2026-12-21 | assets | [N4の移動動画の次の素材計画を追加する](2026-12-21_assetsからapp_N4の移動動画の次の素材計画を追加する.md) | 済み | 2026-12-21 | 2026-12-21 | [#352](https://github.com/s1300105/nihongo-school/pull/352) |
| 2026-12-21 | assets | [N4の町間移動動画を組み込む](2026-12-21_assetsからapp_N4の町間移動動画を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#321](https://github.com/s1300105/nihongo-school/pull/321)、[#334](https://github.com/s1300105/nihongo-school/pull/334) |
| 2026-12-21 | assets | [N4の獏の峠と獏を組み込む](2026-12-21_assetsからapp_N4の獏の峠と獏を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#301](https://github.com/s1300105/nihongo-school/pull/301)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-21 | assets | [N4の猫又の宿場町と猫又を組み込む](2026-12-21_assetsからapp_N4の猫又の宿場町と猫又を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#314](https://github.com/s1300105/nihongo-school/pull/314)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-21 | assets | [N4の灯台の岬とアマビエを組み込む](2026-12-21_assetsからapp_N4の灯台の岬とアマビエを組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#285](https://github.com/s1300105/nihongo-school/pull/285)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-21 | assets | [N4の夏祭りの城下町と鬼を組み込む](2026-12-21_assetsからapp_N4の夏祭りの城下町と鬼を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#292](https://github.com/s1300105/nihongo-school/pull/292)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-21 | assets | [N4のみかんの島と人魚を組み込む](2026-12-21_assetsからapp_N4のみかんの島と人魚を組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#314](https://github.com/s1300105/nihongo-school/pull/314)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-20 | content | [N4 の町2〜8 の教材（#268）を読み込めるようにしてほしい：電話の相手・話し手の名前・点検の道具](2026-12-20_contentからapp_N4町2〜8の教材の読み込み.md) | 済み | 2026-12-20 | 2026-12-21 | [#297](https://github.com/s1300105/nihongo-school/pull/297)、[#303](https://github.com/s1300105/nihongo-school/pull/303) |
| 2026-12-20 | content | [N4 の町1 の教材（#268）を読み込めるようにしてほしい：電話の相手・話し手の名前・テスト・点検の道具](2026-12-20_contentからapp_N4町1の教材の読み込み.md) | 済み | 2026-12-20 | 2026-12-21 | [#297](https://github.com/s1300105/nihongo-school/pull/297)、[#303](https://github.com/s1300105/nihongo-school/pull/303) |
| 2026-12-20 | content | [N4 の文法に足した G169〜G179 を、文法の検査で見分けられるようにしてほしい](2026-12-20_contentからapp_N4の文法G169〜G179の検査.md) | 済み | 2026-12-20 | 2026-12-21 | [#303](https://github.com/s1300105/nihongo-school/pull/303) |
| 2026-12-20 | assets | [N4の港の倉庫街と一反木綿を組み込む](2026-12-20_assetsからapp_N4の港の倉庫街と一反木綿を組み込む.md) | 済み | 2026-12-20 | 2026-12-21 | [#272](https://github.com/s1300105/nihongo-school/pull/272)、[#306](https://github.com/s1300105/nihongo-school/pull/306) |
| 2026-12-20 | assets | [N4の浜の茶屋と唐傘おばけを組み込む](2026-12-20_assetsからapp_N4の浜の茶屋と唐傘おばけを組み込む.md) | 済み | 2026-12-20 | 2026-12-21 | [#305](https://github.com/s1300105/nihongo-school/pull/305)、[#306](https://github.com/s1300105/nihongo-school/pull/306) |
| 2026-12-20 | assets | [N4の古い屋敷町と座敷わらしを組み込む](2026-12-20_assetsからapp_N4の古い屋敷町と座敷わらしを組み込む.md) | 済み | 2026-12-21 | 2026-12-21 | [#314](https://github.com/s1300105/nihongo-school/pull/314)、[#317](https://github.com/s1300105/nihongo-school/pull/317) |
| 2026-12-19 | review | [関所の回答をサーバーで採点し、直後の復習で誤答を優先する](2026-12-19_reviewからapp_関所の採点と復習順.md) | 済み | 2026-12-19 | 2026-12-19 | [#190](https://github.com/s1300105/nihongo-school/pull/190) |
| 2026-12-19 | review | [町を終えたら次の町への出口を見せてください](2026-12-19_reviewからapp_町を終えた後の出口案内.md) | 済み | 2026-12-19 | 2026-12-19 | [#192](https://github.com/s1300105/nihongo-school/pull/192) |
| 2026-12-19 | review | [町の途中で次の場所が画面外でも進み方を示してください](2026-12-19_reviewからapp_町の途中で次の場所が画面外.md) | 済み | 2026-12-19 | 2026-12-19 | [#213](https://github.com/s1300105/nihongo-school/pull/213) |
| 2026-12-19 | review | [地図の軽量化を本番に反映した後、全8町の最初の地点で描画負荷を再確認してください](2026-12-19_reviewからapp_本番の地図の描画負荷の再確認.md) | 済み | 2026-12-19 | 2026-12-19 | なし（[#209](https://github.com/s1300105/nihongo-school/pull/209)・[#225](https://github.com/s1300105/nihongo-school/pull/225) で軽くし、測り直した） |
| 2026-12-19 | review | [春の関所に合格したことをホームでも示してください](2026-12-19_reviewからapp_春の関所の合格後の案内.md) | 済み | 2026-12-19 | 2026-12-19 | [#216](https://github.com/s1300105/nihongo-school/pull/216) |
| 2026-12-19 | review | [通常レッスンで電話の効果音を先読みしない](2026-12-19_reviewからapp_レッスンの効果音の先読み.md) | 済み | 2026-12-19 | 2026-12-19 | [#227](https://github.com/s1300105/nihongo-school/pull/227) |
| 2026-12-19 | review | [デモでレッスンを終えると、保存に失敗することがある](2026-12-19_reviewからapp_デモの保存応答.md) | 済み | 2026-12-19 | 2026-12-19 | [#187](https://github.com/s1300105/nihongo-school/pull/187) |
| 2026-12-19 | review | [N5の復習で使う語の順番と、絵・会話の採点を直す](2026-12-19_reviewからapp_N5全町再点検.md) | 済み | 2026-12-19 | 2026-12-19 | [#259](https://github.com/s1300105/nihongo-school/pull/259) |
| 2026-12-19 | review | [N5本番の絵の問題の録音不足と読みの再収録](2026-12-19_reviewからapp_N5の英文と本番音声.md) | 済み | 2026-12-19 | 2026-12-19 | [#238](https://github.com/s1300105/nihongo-school/pull/238)、[#243](https://github.com/s1300105/nihongo-school/pull/243) |
| 2026-12-19 | review | [初回カードの表示順で未習の例文を止める](2026-12-19_reviewからapp_N5の初回表示と添削.md) | 済み | 2026-12-19 | 2026-12-19 | [#245](https://github.com/s1300105/nihongo-school/pull/245) |
| 2026-12-19 | content | [N5の録音の読み直し（109文）](2026-12-19_contentからapp_N5の録音の読み直し.md) | 済み | 2026-12-19 | 2026-12-19 | — |
| 2026-12-19 | assets | [道で出会う妖怪4体の3Dモデルを登録する](2026-12-19_assetsからapp_道で出会う妖怪4体の登録.md) | 済み | 2026-12-19 | 2026-12-19 | [#211](https://github.com/s1300105/nihongo-school/pull/211) |
| 2026-12-19 | assets | [町3〜8の移動動画を登録して再生を確認する](2026-12-19_assetsからapp_町3〜8の移動動画の組み込み.md) | 済み | 2026-12-19 | 2026-12-19 | [#200](https://github.com/s1300105/nihongo-school/pull/200) |
| 2026-12-19 | assets | [河童の宿題の提出動画を反映](2026-12-19_assetsからapp_河童の宿題の提出動画を反映.md) | 済み | 2026-12-19 | 2026-12-19 | [[#247](https://github.com/s1300105/nihongo-school/pull/247)](https://github.com/s1300105/nihongo-school[#247](https://github.com/s1300105/nihongo-school/pull/247)) |
| 2026-12-19 | assets | [町の地図で影と反射の重複描画を省く](2026-12-19_assetsからapp_地図の影と反射の重複描画を省く.md) | 済み | 2026-12-19 | 2026-12-19 | [#225](https://github.com/s1300105/nihongo-school/pull/225) |
| 2026-12-18 | review | [電話の回答欄が出ても、相手の最後のせりふを見える位置に保つ](2026-12-18_reviewからapp_電話の直前のせりふ.md) | 済み | 2026-12-18 | 2026-12-18 | [#160](https://github.com/s1300105/nihongo-school/pull/160) |
| 2026-12-18 | review | [聞き取りの自動生成選択肢で文脈に合わない置換を避ける](2026-12-18_reviewからapp_聞き取りの選択肢.md) | 済み | 2026-12-18 | 2026-12-18 | [#133](https://github.com/s1300105/nihongo-school/pull/133) |
| 2026-12-18 | review | [町1の初回レッスン完了時の例外、文字切れ、デモ教材のずれ](2026-12-18_reviewからapp_町1の完了画面と文字切れ.md) | 済み | 2026-12-18 | 2026-12-18 | [#134](https://github.com/s1300105/nihongo-school/pull/134)、[#135](https://github.com/s1300105/nihongo-school/pull/135) |
| 2026-12-18 | review | [末尾のスキップで保存が繰り返される問題、点数のずれ、聞き取りの誤答](2026-12-18_reviewからapp_末尾のスキップと聞き取りの誤答.md) | 済み | 2026-12-18 | 2026-12-18 | [#152](https://github.com/s1300105/nihongo-school/pull/152) |
| 2026-12-18 | content | [教えた語の点検（audit-taught）に残る 7 件を、アプリの側で直してほしい](2026-12-18_contentからapp_教えた語の点検の残り7件.md) | 済み | 2026-12-18 | 2026-12-18 | [#171](https://github.com/s1300105/nihongo-school/pull/171) |
| 2026-12-18 | content | [世界観.md に「N5 の最後（8-8・8-9）はくだけた形も使う」と書き足す](2026-12-18_contentからapp_N5のくだけた話し方.md) | 済み | 2026-12-18 | 2026-12-18 | [#103](https://github.com/s1300105/nihongo-school/pull/103) |
| 2026-12-18 | assets | [単語の絵の範囲を計画に反映し、重複した依頼を整理する](2026-12-18_assetsからapp_単語の絵の範囲の反映.md) | 済み | 2026-12-18 | 2026-12-18 | なし（この依頼の受領の PR で計画を直した。[#116](https://github.com/s1300105/nihongo-school/pull/116) は閉じた） |

<!-- requests:end -->
