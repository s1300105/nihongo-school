import { describe, expect, it } from "vitest";
import { exerciseKey, firstSquares, forEveryone, issuesText, lessonOfItem, lessonSquares, shownOf, squaresLabel, stepCode, stepsOf } from "./admin-review";
import type { Exercise } from "./lesson/build";

const choice = (prompt: string, answer: string): Exercise => ({ kind: "choice", label: "Pick", prompt, promptJa: true, options: [answer, "x"], optionsJa: false, answer: 0 });
const made = (exercises: Exercise[], shared = exercises.map(() => true), plays = 0) => ({ exercises, shared, plays });
const tip: Exercise = { kind: "tip", tip: { pattern: "N は N です", explanation: "is", examples: [] } } as unknown as Exercise;

describe("admin review", () => {
  it("walks a place in a student's order: its lessons, the call, the meeting on the road, Kappa's notebook", () => {
    const steps = stepsOf(
      lessonSquares(4, 7),
      new Map([
        [1, made([tip, choice("店", "shop")])],
        [5, made([choice("水", "water")])],
        [3, made([choice("パン", "bread")])],
      ]),
      true, [{ key: "homework:私はかっぱです。", x: choice("a", "b") }], true);
    expect(steps.map((s) => `${s.part}・${s.n}`)).toEqual([
      "Square 4・Lesson 1・1",
      "Square 4・Lesson 1・2",
      "Square 5・Lesson 4「Listen」・1",
      "Square 6・Lesson 10・1",
      "電話・1",
      "出会い（道で）・1",
      "河童のノート（復習）・1",
    ]);
    expect(steps[2].key).toMatch(/^L5:/);
    expect(steps.map((s) => stepCode("n5-2-3", s))).toEqual(["n5-2-3-1", "n5-2-3-1", "n5-2-3-4", "n5-2-3-10", "n5-2-3", "n5-2-3", "n5-2-3"]);
    expect(steps.map((s) => lessonOfItem(s.key))).toEqual([1, 1, 5, 3, null, null, null]);
    expect(steps[4].key).toBe("call");
    expect(steps[5].key).toBe("meet");
    expect(steps[6].key).toBe("homework:私はかっぱです。");
  });

  it("tells the screens everyone gets from a student's own review, and from a lesson played again", () => {
    const two = [choice("店", "shop"), choice("水", "water")];
    const steps = stepsOf(lessonSquares(1), new Map([[1, made(two, [false, true])], [2, made(two, [false, false], 1)]]), true, []);
    expect(steps.map((s) => (s.kind === "exercise" ? s.scope : s.kind))).toEqual(["review", "shared", "replay", "replay", "call"]);
    expect(steps.map(forEveryone)).toEqual([false, true, false, false, true]);
  });

  it("counts the squares of places through the town as the map does", () => {
    const first = firstSquares([{ number: 2, practice: 7 }, { number: 1, practice: 0 }, { number: 3 }]);
    expect([...first]).toEqual([[1, 1], [2, 2], [3, 5]]);
    expect([squaresLabel(1), squaresLabel(2, 7)]).toEqual(["Square 1", "Square 2〜4"]);
    expect(lessonSquares(2, 7).map((x) => x.lessons.length)).toEqual([3, 3, 4]);
  });

  it("keys a screen by its lesson, kind, question and answer, so the same screen keeps its review", () => {
    expect(exerciseKey(1, choice("店", "shop"))).toBe(exerciseKey(1, choice("店", "shop")));
    expect(exerciseKey(1, choice("店", "shop"))).not.toBe(exerciseKey(2, choice("店", "shop")));
    const other = (options: string[]) => exerciseKey(1, { ...choice("店", "shop"), options, answer: options.indexOf("shop") } as Exercise);
    expect(other(["shop", "x"])).toBe(other(["x", "shop"])); // (shuffled only)
    expect(other(["shop", "x"])).not.toBe(other(["shop", "y"])); // (another choice is to be checked too)
    expect(exerciseKey(1, choice("店".repeat(700), "shop")).length).toBeLessThanOrEqual(600);
  });

  it("keeps what the screen showed, and writes problems out as text", () => {
    const [step] = stepsOf(lessonSquares(1), new Map([[1, made([choice("店", "shop")])]]), false, []);
    const shown = shownOf(step);
    expect(shown.where).toBe("Square 1・Lesson 1・1");
    expect(shown.answer).toBe("shop");
    const text = issuesText([{ place: "n5-2-1-1 狸の市場町", review: { item: step.key, verdict: "problem", issues: ["en", "choices"], comment: "訳が変", resolved: false, updatedAt: "", shown } }]);
    expect(text).toContain("英語・訳がおかしい、選択肢がおかしい");
    expect(text).toContain("コメント：訳が変");
  });
});
