import { describe, expect, it } from "vitest";
import { exerciseKey, issuesText, shownOf, stepsOf } from "./admin-review";
import type { Exercise } from "./lesson/build";

const choice = (prompt: string, answer: string): Exercise => ({ kind: "choice", label: "Pick", prompt, promptJa: true, options: [answer, "x"], optionsJa: false, answer: 0 });
const tip: Exercise = { kind: "tip", tip: { pattern: "N は N です", explanation: "is", examples: [] } } as unknown as Exercise;

describe("admin review", () => {
  it("walks a place in a student's order: its lessons, the call, the meeting on the road, Kappa's notebook", () => {
    const steps = stepsOf([{ lesson: 1, exercises: [tip, choice("店", "shop")] }, { lesson: 4, exercises: [choice("水", "water")] }, { lesson: 3, exercises: [choice("パン", "bread")] }], true, [{ key: "homework:私はかっぱです。", x: choice("a", "b") }], true);
    expect(steps.map((s) => `${s.part}・${s.n}`)).toEqual([
      "レッスン1・1",
      "レッスン1・2",
      "レッスン2・1",
      "レッスン3・1",
      "電話・1",
      "出会い（道で）・1",
      "河童のノート（復習）・1",
    ]);
    expect(steps[2].key).toMatch(/^L4:/);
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
    const [step] = stepsOf([{ lesson: 1, exercises: [choice("店", "shop")] }], false, []);
    const shown = shownOf(step);
    expect(shown.where).toBe("レッスン1・1");
    expect(shown.answer).toBe("shop");
    const text = issuesText([{ place: "町2・場所1", review: { item: step.key, verdict: "problem", issues: ["en", "choices"], comment: "訳が変", resolved: false, updatedAt: "", shown } }]);
    expect(text).toContain("英語・訳がおかしい、選択肢がおかしい");
    expect(text).toContain("コメント：訳が変");
  });
});
