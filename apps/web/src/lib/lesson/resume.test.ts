import { describe, expect, it } from "vitest";
import type { Exercise } from "./build";
import { type Halfway, keep, printOf, takeUp } from "./resume";

const q = (prompt: string): Exercise => ({ kind: "choice", label: "What does this mean?", prompt, promptJa: true, options: ["a", "b"], optionsJa: false, answer: 0 });
const print = printOf([q("水"), q("山"), q("川")]);
const where: Halfway = { queue: [0, 1, 2, 0], pos: 2, first: [[0, false], [1, true]], given: [[0, 1]], skipped: [], mended: [], seconds: 40, key: "k" };
const NOW = Date.parse("2026-12-25T00:00:00Z");
const raw = keep("s1:place:p1:2", print, where, NOW);

describe("takeUp", () => {
  it("goes on where the same student left the same questions", () => {
    expect(takeUp(raw, "s1:place:p1:2", print, NOW + 60_000)).toMatchObject({ from: where });
  });
  it("says how many answers are gone when the questions have changed", () => {
    expect(takeUp(raw, "s1:place:p1:2", printOf([q("山"), q("水"), q("川")]), NOW)).toEqual({ lost: 2, key: "k", first: where.first, seconds: 40 });
  });
  it("is nothing for another student or lesson, after a day, or with nothing answered", () => {
    expect(takeUp(raw, "s2:place:p1:2", print, NOW)).toBeNull();
    expect(takeUp(raw, "s1:place:p1:1", print, NOW)).toBeNull();
    expect(takeUp(raw, "s1:place:p1:2", print, NOW + 25 * 3_600_000)).toBeNull();
    expect(takeUp(keep("s1:place:p1:2", print, { ...where, first: [] }, NOW), "s1:place:p1:2", print, NOW)).toBeNull();
  });
  it("takes nothing broken", () => {
    for (const bad of [null, "", "{", "null", "3"]) expect(takeUp(bad, "x", print, NOW)).toBeNull();
    expect(takeUp(keep("p", print, { ...where, pos: 9 }, NOW), "p", print, NOW)).toEqual({ lost: 2, key: "k", first: where.first, seconds: 40 });
  });
});
