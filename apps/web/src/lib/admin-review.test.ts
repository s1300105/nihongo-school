import { describe, expect, it } from "vitest";
import { exerciseKey, issuesText, PARTS, shownOf, stepsOf } from "./admin-review";
import type { Exercise } from "./lesson/build";

const choice = (prompt: string, answer: string): Exercise => ({ kind: "choice", label: "Pick", prompt, promptJa: true, options: [answer, "x"], optionsJa: false, answer: 0 });
const tip: Exercise = { kind: "tip", tip: { pattern: "N は N です", explanation: "is", examples: [] } } as unknown as Exercise;

describe("admin review", () => {
  it("walks a place in a student's order: lessons 1-3, the call, the meeting on the road, Kappa's notebook", () => {
    const steps = stepsOf([[tip, choice("店", "shop")], [choice("水", "water")], [choice("パン", "bread")]], true, [{ key: "homework:私はかっぱです。", x: choice("a", "b") }], true);
    expect(steps.map((s) => `${s.part}・${s.n}`)).toEqual([
      `${PARTS[0]}・1`,
      `${PARTS[0]}・2`,
      `${PARTS[1]}・1`,
      `${PARTS[2]}・1`,
      `${PARTS[3]}・1`,
      `${PARTS[4]}・1`,
      `${PARTS[5]}・1`,
    ]);
    expect(steps[4].key).toBe("call");
    expect(steps[5].key).toBe("meet");
    expect(steps[6].key).toBe("homework:私はかっぱです。");
  });

  it("keys a screen by its lesson, kind, question and answer, so the same screen keeps its review", () => {
    expect(exerciseKey(1, choice("店", "shop"))).toBe(exerciseKey(1, choice("店", "shop")));
    expect(exerciseKey(1, choice("店", "shop"))).not.toBe(exerciseKey(2, choice("店", "shop")));
    expect(exerciseKey(1, choice("店".repeat(700), "shop")).length).toBeLessThanOrEqual(600);
  });

  it("keeps what the screen showed, and writes problems out as text", () => {
    const [step] = stepsOf([[choice("店", "shop")], [], []], false, []);
    const shown = shownOf(step);
    expect(shown.where).toBe(`${PARTS[0]}・1`);
    expect(shown.answer).toBe("shop");
    const text = issuesText([{ place: "町2・場所1", review: { item: step.key, verdict: "problem", issues: ["en", "choices"], comment: "訳が変", resolved: false, updatedAt: "", shown } }]);
    expect(text).toContain("英語・訳がおかしい、選択肢がおかしい");
    expect(text).toContain("コメント：訳が変");
  });
});
