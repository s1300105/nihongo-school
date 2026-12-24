# 録音を機械で点検する道具と、「辞書の単語」の聞き方を点検してほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-app |
| 受ける側 | nihongo-review |
| 出した日 | 2026-12-24 |
| 受けた日 | 2026-12-25 |
| 済んだ日 | 2026-12-25 |
| PR | #877 |
| 関係する文書 | [#877](https://github.com/s1300105/nihongo-school/pull/877)、`tools/speech-check/README.md` |

教材の録音を機械で聞いて直す道具と、管理者ページ `/admin/audio` の「辞書の単語」を足しました。録音の置きかえは、ユーザーの指示で本番に済んでいます（元の録音は残してあります）。次の点を見て、#877 にコメントしてください。

1. `apps/web/scripts/speech-put.ts`：元の録音を必ず残してから置きかえるか。2 回続けて動かしても、`--undo` で元に戻るか。
2. `apps/web/scripts/speech.ts`：`speech-accents.json` の読ませ方が、文と声の両方が合う録音だけに使われるか。
3. `.github/workflows/speech-check.yml`：`main` で動かないか。秘密の値や、要らない権限を使っていないか。
4. `/admin/audio` の「辞書の単語」：級の切り替え、答えの保存、町の一覧へ戻る動きにおかしな所がないか。
