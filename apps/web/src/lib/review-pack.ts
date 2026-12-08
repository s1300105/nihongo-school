/** A lesson's review material: the set's expressions plus the review pack (or a stand-in made from the set). Pure. */

export type Pair = { ja: string; en: string };
export type PackExpression = { position: number; examples: Pair[]; related: Pair[]; nuance_en: string; variant_ja: string };
export type Drill = { ja_with_blank: string; choices: string[]; answer: number; en: string };
export type QuizKind = "choose" | "particle" | "order" | "listen";
export type QuizItem = {
  kind: QuizKind;
  prompt_en: string;
  ja: string;
  ja_with_blank: string;
  chunks: string[];
  choices: string[];
  answer: number;
  explanation_en: string;
  expression_position: number;
};
export type ReviewPack = { expressions: PackExpression[]; grammar_drill: Drill[]; quiz: QuizItem[] };
export type SetExpression = { position: number; expression: string; reading: string; meaning_en: string; example_ja: string; example_en: string };

/** The same order every time for the same seed, so a page shows the same options on every visit. */
export function shuffle<T>(items: T[], seed: number): T[] {
  const a = [...items];
  let x = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Without an AI pack: a quiz built from the set (pick the expression for a meaning; hear an example, pick its meaning). */
export function fallbackPack(exprs: SetExpression[]): ReviewPack {
  const quiz: QuizItem[] = [];
  for (const [i, e] of exprs.entries()) {
    const others = exprs.filter((o) => o.position !== e.position);
    const pick = (n: number) => shuffle(others, e.position * 7 + n).slice(0, 3);
    const choose = shuffle([e, ...pick(1)], e.position);
    quiz.push({
      kind: "choose",
      prompt_en: e.meaning_en,
      ja: e.expression,
      ja_with_blank: "",
      chunks: [],
      choices: choose.map((o) => o.expression),
      answer: choose.indexOf(e),
      explanation_en: `${e.expression}（${e.reading}）= ${e.meaning_en}`,
      expression_position: e.position,
    });
    if (i % 2 === 1 && e.example_ja) {
      const listen = shuffle([e, ...pick(2)], e.position + 3);
      quiz.push({
        kind: "listen",
        prompt_en: "",
        ja: e.example_ja,
        ja_with_blank: "",
        chunks: [],
        choices: listen.map((o) => o.example_en),
        answer: listen.indexOf(e),
        explanation_en: `${e.example_ja} = ${e.example_en}`,
        expression_position: e.position,
      });
    }
  }
  return { expressions: [], grammar_drill: [], quiz };
}

/** Quiz results per expression: right only if every item about it was answered right. */
export function resultsByExpression(items: QuizItem[], right: boolean[]): Map<number, boolean> {
  const out = new Map<number, boolean>();
  items.forEach((q, i) => {
    if (!q.expression_position || right[i] === undefined) return;
    out.set(q.expression_position, (out.get(q.expression_position) ?? true) && right[i]);
  });
  return out;
}
