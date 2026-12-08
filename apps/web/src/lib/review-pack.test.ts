import { describe, expect, it } from "vitest";
import { fallbackPack, resultsByExpression, shuffle } from "./review-pack";

const exprs = [1, 2, 3, 4].map((p) => ({ position: p, expression: `E${p}`, reading: `r${p}`, meaning_en: `m${p}`, example_ja: `例${p}`, example_en: `ex${p}` }));

describe("review pack", () => {
  it("shuffles the same way for the same seed", () => {
    expect(shuffle([1, 2, 3, 4, 5], 7)).toEqual(shuffle([1, 2, 3, 4, 5], 7));
    expect(shuffle([1, 2, 3, 4, 5], 7).sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it("builds a quiz from the set when there is no pack", () => {
    const { quiz } = fallbackPack(exprs);
    expect(quiz.filter((q) => q.kind === "choose")).toHaveLength(4);
    expect(quiz.filter((q) => q.kind === "listen")).toHaveLength(2);
    for (const q of quiz) {
      expect(q.choices).toHaveLength(4);
      expect(q.choices[q.answer]).toBe(q.kind === "choose" ? `E${q.expression_position}` : `ex${q.expression_position}`);
    }
  });
  it("marks an expression right only if all its items were right", () => {
    const { quiz } = fallbackPack(exprs);
    const right = quiz.map((q) => !(q.kind === "listen" && q.expression_position === 2));
    const r = resultsByExpression(quiz, right);
    expect(r.get(1)).toBe(true);
    expect(r.get(2)).toBe(false);
  });
});
