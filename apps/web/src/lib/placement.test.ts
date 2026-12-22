import { describe, expect, it } from "vitest";
import { placementSettled, QUESTIONS, scorePlacement } from "./placement";

/** Answers one by one as the level check does (right or not, by question), until it ends. */
function take(right: (i: number) => boolean) {
  const out: (number | null)[] = [];
  while (!placementSettled(out)) out.push(right(out.length) ? QUESTIONS[out.length].answer : null);
  return out;
}

describe("level check", () => {
  it("ends early only when the questions left cannot change the level", () => {
    // every pattern of right and wrong answers
    for (let bits = 0; bits < 1 << QUESTIONS.length; bits++) {
      const right = (i: number) => !!(bits & (1 << i));
      const all = QUESTIONS.map((q, i) => (right(i) ? q.answer : null));
      const level = scorePlacement(all).level;
      if (scorePlacement(take(right)).level !== level) throw new Error(`pattern ${bits}: not ${level}`);
    }
  });
  it("asks a beginner about half of it, and never more than all", () => {
    expect(take(() => false)).toHaveLength(7);
    expect(take(() => true).length).toBeLessThanOrEqual(QUESTIONS.length);
    expect(scorePlacement(take(() => true)).level).toBe("n3");
  });
});
