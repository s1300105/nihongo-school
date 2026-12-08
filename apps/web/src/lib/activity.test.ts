import { describe, expect, it } from "vitest";
import { activityWeeks, level, streak } from "./activity";

describe("review activity", () => {
  const counts = new Map([
    ["2026-12-08", 3],
    ["2026-12-07", 12],
    ["2026-12-06", 1],
    ["2026-12-04", 30],
  ]);
  it("lays out weeks Monday to Sunday, oldest first", () => {
    const w = activityWeeks(counts, "2026-12-08", "2026-12-07", 2);
    expect(w[0][0].day).toBe("2026-11-30");
    expect(w[1].map((d) => d.count)).toEqual([12, 3, 0, 0, 0, 0, 0]);
    expect(w[1][2].future).toBe(true);
    expect(w[0][4].count).toBe(30);
  });
  it("counts the streak back from today, or from yesterday", () => {
    expect(streak(counts, "2026-12-08")).toBe(3);
    expect(streak(counts, "2026-12-09")).toBe(3);
    expect(streak(counts, "2026-12-10")).toBe(0);
  });
  it("buckets counts into four steps", () => {
    expect([0, 1, 5, 10, 20].map(level)).toEqual([0, 1, 2, 3, 4]);
  });
});
