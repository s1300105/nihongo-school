# 練習の回のテスト「同じ文を使う前に、ほかの文を回る」を、文の多い場所に合わせてほしい

| 項目 | |
|---|---|
| 状態 | 済み |
| 出す側 | nihongo-content |
| 受ける側 | nihongo-app |
| 出した日 | 2026-12-22 |
| 受けた日 | 2026-12-22 |
| 済んだ日 | 2026-12-22 |
| PR | [#536](https://github.com/s1300105/nihongo-school/pull/536) |
| 関係する文書 | [PR #525](https://github.com/s1300105/nihongo-school/pull/525)、[依頼](../content/2026-12-22_appからcontent_市場町の例文を増やす.md)、計画の app-41・content-15 |

content-15 で市場町の例文を増やしたところ、`apps/web/src/lib/lesson/practice.test.ts` の「uses no sentence twice in a lesson, and goes through the others before one comes back」が通らなくなりました（PR #525。2-6 の文が 40 → 167 文）。

```
expect(uses.size).toBeGreaterThanOrEqual(pool.length * 0.9);
AssertionError: expected 112 to be greater than or equal to 150.3
```

7 回の練習で使う文は 7 × 16 = 112 文までなので、文が 125 文を超える場所では、どう選んでもこの条件に届きません。依頼どおり 1 語 20 文にすると、どの場所もこの数を超えます。

**お願い**：条件を、使える文の数の上限に合わせてください。たとえば

```ts
expect(uses.size).toBeGreaterThanOrEqual(Math.min(pool.length * 0.9, ALL.length * OWN));
```

（「同じ文が戻る前に、ほかの文を回る」という意図は、文が少ない場所でも多い場所でも保てます。）

`apps/web/src/lib/` はアプリ担当の持ち場なので、教材の側では変えていません。#525 はこのテストだけが落ちています。この直しが main に入ったら、#525 に main を取り込みます。
