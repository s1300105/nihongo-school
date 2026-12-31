import { describe, expect, it } from "vitest";
import { type Ending, endingOf, keepEnding } from "./ended";

const ending: Ending = { reward: { coins: 5, streak: 2, streak_before: 1 }, accuracy: 95, seconds: 200, title: "Lesson complete!", exitHref: "/home?town=n5-market" };
const NOW = Date.parse("2026-12-27T06:03:38Z");
const raw = keepEnding("/place/p1?lesson=1", ending, NOW);

describe("endingOf", () => {
  it("is the result shown when the page was loaded anew", () => {
    expect(endingOf(raw, "/place/p1?lesson=1", NOW + 3000)).toEqual(ending);
  });
  it("is nothing for another lesson, or long after", () => {
    expect(endingOf(raw, "/place/p1?lesson=2", NOW)).toBeNull();
    expect(endingOf(raw, "/place/p1?lesson=1", NOW + 2 * 3_600_000)).toBeNull();
  });
  it("takes nothing broken", () => {
    for (const bad of [null, "", "{", "null", "3", JSON.stringify({ page: "/x", at: NOW })]) expect(endingOf(bad, "/x", NOW)).toBeNull();
  });
});
