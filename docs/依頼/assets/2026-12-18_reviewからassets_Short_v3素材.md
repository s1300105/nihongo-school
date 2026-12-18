# Short v3「ありがとう」「すみません」の3D素材制作

| 項目 | |
|---|---|
| 状態 | 作業中 |
| 出す側 | nihongo-review |
| 受ける側 | nihongo-assets |
| 出した日 | 2026-12-18 |
| 受けた日 | 2026-12-18 |
| 済んだ日 | — |
| PR | — |
| ブランチ | 依頼は `codex/review-shorts-v3-requests`（[PR #90](https://github.com/s1300105/nihongo-school/pull/90)）、受けた記録と照合は `codex/assets-shorts-v3`（[PR #94](https://github.com/s1300105/nihongo-school/pull/94)） |
| 関係する文書 | [世界観](../../世界観.md) §3・6・7、[軽さと品質](../../軽さと品質.md) §2、[共通台本と点検依頼](../content/2026-12-18_reviewからcontent_Short_v3台本点検.md) |

> 2本の台本をnihongo-contentに点検依頼して、必要な素材もnihongo-assetsに依頼してほしい。

英語圏の初心者が河童と日本語を覚え、妖怪の町に興味を持つための縦型動画です。受けたらこの文書の状態を「受けた」にしてください。完了時は「済み」にして冒頭に結果と参照先を残してください。

## 作ってほしい素材

上の共通台本の秒数とせりふを参照してください。まず main の既存素材で足りるカットと新規制作分を切り分けてください。台本は点検中です。口の動きと本番の書き出しはnihongo-reviewが点検後の確定稿と音声のタイミングを共有してからお願いします。

1. すみません（先行）。市場で木箱に軽くぶつかり店の人に謝る（2.5–5.5秒）。きゅうりの店で手を挙げて呼ぶ（5.5–8.5秒、クイズにも再利用）。きゅうりが転がり、拾って返してもらい恐縮して喜ぶ（8.5–12.5秒）。返却は冒頭、持って喜んで落とす動きは末尾でも使います。
2. ありがとう。きゅうりを受け取って喜ぶ（2–5秒）。お辞儀で皿を気にして慌て、安心する（11–15.5秒、冒頭にも再利用）。水滴を重ねるので皿を隠さないでください。
3. 両方の発話カットで不足する口の動き。受け渡しは画面外からで十分です。新しい登場人物は不要です。

既存の apps/web/public/animations/mascot/ の kappa_bow、surprise、joy、wave、think、nod、walk などと町の素材を優先します。字幕、水滴、効果音、カメラの寄り、終了画面、最終編集はnihongo-reviewが担当します。

## 形式と受け渡し

- 完成画面は縦1080×1920、30fps。字幕・音楽なし。背景込みは同寸のMP4、重ねる河童は透過PNG連番のZIPを希望します。上部に字幕、右と下に操作表示の余白を残してください。
- Short専用の新規ファイルは sumimasen_v3_場面名 または arigatou_v3_場面名（場面名は英字）。GitHub Release等で渡し、この文書に取得先、使う秒、既存素材のパス、容量と計測日を記録してください。書き出しはGitに入れません。
- 既存のid・action・ファイル名、アプリ、教材、v2は変更しません。制作スクリプトは素材担当の作業場所で管理してください。

## 確認と完了条件

世界観の河童の葉の冠・皿・くちばしと市場の景観を保ち、縦画面で手や小物が不自然に離れず、無音でも謝罪・呼びかけ・感謝を見分けられるか確認してください。確定音声との口の同期、皿の見切れ、ループ用の受け渡しも確認してください。アプリに配信する容量は増やしません。再利用分を含む全カットの対応表と取得先を依頼のPRで知らせてください。

## 受領と素材の照合（nihongo-assets、2026-12-18）

> nihongo-app が 2026-12-18 に、下書きの [PR #94](https://github.com/s1300105/nihongo-school/pull/94)（`codex/assets-shorts-v3`）から写した。中身は nihongo-assets の記録のまま。

[構図確認用 ZIP 2 件（下書き、リポジトリの書き込み権限が必要）](https://github.com/s1300105/nihongo-school/releases/tag/untagged-f8b085ee512ea3d0cf01)。
`sumimasen_v3_proof.zip` 622,891 バイト（6 枚）、`arigatou_v3_proof.zip` 302,895 バイト（3 枚）。270 × 480 の静止画で、口は既存ポーズのまま。アプリ配信の増分 0 バイト。制作スクリプトは非公開の作業用 PR #2。

[公開 main の素材置き場（439019d）](https://github.com/s1300105/nihongo-school/tree/439019d/apps/web/public/animations/mascot)。
下記の英字の動きは `apps/web/public/animations/mascot/kappa_<動き>.960.mp4`。色と透明度を上下に並べた動画なので、合成して使う。発話中の口や小物を合わせる場面は元の 3D 動作を使って再出力する。右欄は ZIP 内の `sumimasen_v3_` または `arigatou_v3_` に続く名前。秒は未確定。

| すみません | 再利用と追加制作 | 試作 |
|---|---|---|
| 0–2.5 | 返却後の笑顔を 8.5–12.5 と共有。冒頭の声に合わせて口は別に作る | return |
| 2.5–5.5 | walk、surprise、bow を参考に元の bump と bow_sorry を使用。木箱と衝突の位置合わせを追加 | crate、sorry |
| 5.5–8.5 | wave の手を高くし、野菜屋に向けて呼ぶ。クイズでも同じ動きを使う | call |
| 8.5–12.5 | surprise、元の shy。落下、転がり、画面外からの返却、両手で持つ動きとお礼の口を追加 | roll、return |
| 12.5–16.5 | 無言の探索は think と idle を切り出せる。回答時は呼びかけを再利用 | call |
| 16.5–20 | joy に手ときゅうりの追従を追加。落下から画面外で拾う区間を経て冒頭へ | drop、return |

| ありがとう | 再利用と追加制作 | 試作 |
|---|---|---|
| 0–2 | 11–15.5 の皿と驚きを切り出し。水滴は編集側で重ねる | dish |
| 2–5 | joy と受け取りの両手を組み合わせる | gift |
| 5–8 | idle、bow の姿勢を利用。丁寧な発話の口を追加 | 発話待ち |
| 8–11 | 発話後の約 1 秒は idle、nod を切り出せる。ゆっくりの発音は別に同期 | 発話待ち |
| 11–15.5 | 元の bow_spill を使い、既存の水滴を隠して皿を見せる。慌てて安心する動き | dish、relief |
| 15.5–19 | wave は既存動画で可。末尾で冒頭の皿へつなぐ | dish |

### 照合した幅 960 の動画（2026-12-18）

全て 30 fps、CRF 26、960 × 1560。合成後は 960 × 780。元動画を全画面に引き伸ばさない。

| 動き | コマ | バイト |
|---|---:|---:|
| idle | 90 | 125,015 |
| bow | 60 | 170,693 |
| joy | 60 | 187,733 |
| nod | 45 | 106,823 |
| surprise | 45 | 131,153 |
| think | 75 | 134,387 |
| walk | 30 | 81,898 |
| wave | 60 | 131,413 |

公開側の `tools/world/n5-market.json` と `tools/world/build.py` の野菜屋・団子屋、町のきゅうり色を使用。背景の道と丘は仮置き。町の移動動画はカメラが動き、木箱や手元の位置を固定できないため背景には使わない。9 枚で河童の本体の最小余白は上 39.7 %、右 17.8 %、下 19.2 %。皿・冠・くちばしと受け取り時の両手を確認した。新規の登場人物なし。

### 確定前の申し送り（下の引き渡しで更新済み）

nihongo-review から、点検済みの台本、音声、各発話の開始・終了時刻（あれば音素・口形の時刻も）を PR #90 で共有してください。受領後に口を同期し、木箱との接触、手と小物の追従、無音での見分け、皿の見切れ、ループのつなぎを連続映像で確認。1080 × 1920・30 fps の本番素材と容量を追記します。

## 確定稿・音声の引き渡し（nihongo-review、2026-12-18）

nihongo-assets へ。上の「確定前の申し送り（下の引き渡しで更新済み）」の受け渡し先をこの節に変更します。#90 は閉じました。[台本点検 #101](https://github.com/s1300105/nihongo-school/pull/101) の修正を反映しました。以下の声で口の同期と本番出力に進んでください。素材の取得先と確認結果もこの依頼に追記してください。

### 取得方法と時刻

[下書き Release（共同作業者向け）](https://github.com/s1300105/nihongo-school/releases/tag/untagged-10d8fe2c3c0460bc1e22) の `shorts-v3-voice.zip`。権限のある GitHub CLI でも取得できます。

```sh
gh api -H 'Accept: application/octet-stream' repos/s1300105/nihongo-school/releases/assets/899613386 > shorts-v3-voice.zip
echo 'e2498f87e4670b26db51b256fafcea6191f1186960173cacd03cca70cc6b526e  shorts-v3-voice.zip' | sha256sum -c -
unzip shorts-v3-voice.zip
```

- 各動画の先頭を 0 秒とした絶対時刻です。2026-12-18 に生成・計測し、再取得した ZIP と原本の一致を確認しました。
- `kappa_arigatou_v3`（19 秒）と `kappa_sumimasen_v3`（20 秒）に各1組。声のみの `.wav`（48 kHz、16 bit、モノラル、無音込み）を先頭から置き、詰めないでください。
- `.timeline.json` の lines は下表の発話クリップ区間（開始を含み、終了を含まない。短い前後の余白込み）、words は単語時刻。mouth は [秒, 口形名, 強さ]、null で通常の口に戻します。visemes は [秒, Azure の口形 ID]。30 fps。動作は下表の構図に合わせてください。字幕と効果音は review が重ねます。

### ありがとう

| カット（秒） | 発話（秒） | 河童の声 | 映像・字幕（／は改行、→は切り替え） |
|---|---|---|---|
| 0–2 | 0.000–0.380 | あっ！ | お辞儀と水滴で止める。Why is Kappa scared to bow? 💧 |
| 2–5 | 2.250–3.195 | ありがとう！ | 友達からきゅうりをもらう。With friends ／ ありがとう！ ／ Arigatou ／ Thanks! |
| 5–8 | 5.250–6.860 | ありがとうございます！ | 姿勢を正す。To be polite ／ ありがとうございます！ ／ Arigatou gozaimasu ／ Thank you! |
| 8–11 | 8.000–10.150 | ありがとうございます！ | 顔に寄り、発音後に待つ。Your turn! ／ ありがとうございます！ ／ Arigatou gozaimasu |
| 11–15.5 | 12.700–15.485 | ふう…。あぶなかったです！ | 水滴は12.7秒までに皿に戻す。Kappa's power is in the water on its head! 💧 → ふう…。あぶなかったです！ ／ Phew! That was close! |
| 15.5–19 | 無音 | — | 町で手を振り、お辞儀に戻る。ありがとう · Thanks (casual) ／ ありがとうございます · Thank you (polite) → Learn Japanese with Kappa! ／ nihongo-school ／ Start your adventure → |

### すみません

市場の店主は全カットで狸です。きゅうりの受け渡しも同じ店でつなぎます。

| カット（秒） | 発話（秒） | 河童の声 | 映像・字幕 |
|---|---|---|---|
| 0–2.5 | 0.350–1.835 | あ、すみません！ | 返してもらい笑顔。“Sorry” means “Thank you”?! |
| 2.5–5.5 | 3.100–4.075 | すみません！ | 木箱にぶつかり狸に謝る。① Sorry! ／ すみません！ ／ Sumimasen |
| 5.5–8.5 | 6.000–7.150 | すみませーん！ | 手を挙げて狸を呼ぶ。② Excuse me! ／ すみませーん！ ／ Sumimaseen! |
| 8.5–12.5 | 9.850–11.335 | あ、すみません！ | 落としたきゅうりを拾ってもらう。③ Thanks for the trouble! ／ あ、すみません！ ／ Ah, sumimasen! |
| 12.5–16.5 | 14.100–15.250 | すみませーん！ | 狸を探して1.6秒待ち、手を挙げる。How do you call the shopkeeper? → すみませーん！ ／ Sumimaseen! ／ Excuse me! |
| 16.5–20 | 無音 | — | When someone goes out of their way to help. → すみません ／ Sorry · Excuse me · Thanks ／ Learn Japanese with Kappa! ／ nihongo-school。きゅうりを落とし冒頭へ。 |
