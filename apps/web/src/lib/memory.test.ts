import { describe, expect, it } from "vitest";
import { gradesFrom, markAfter, missedFrom, scheduleMemory, strengthOf } from "./memory";

describe("gradesFrom", () => {
  it("gives each item one grade from the first answers that tested it", () => {
    const tested = [["A"], ["A", "B"], ["B"], [], ["C"], ["C"], ["D"]];
    const firsts = [true, true, false, true, false, false, null];
    const g = gradesFrom(tested, firsts);
    expect(g.get("A")).toBe(3); // all right: Good
    expect(g.get("B")).toBe(2); // right and wrong: Hard
    expect(g.get("C")).toBe(1); // all wrong: Again
    expect(g.has("D")).toBe(false); // not graded (skipped)
  });
  it("counts an item once per question even if the question lists it twice", () => {
    expect(gradesFrom([["A", "A"], ["A"]], [false, true]).get("A")).toBe(2);
  });
  it("counts only the right answers for what a question merely uses", () => {
    const g = gradesFrom([["A", "U"], ["A", "V"], ["B", "V"]], [false, true, false], [["U"], ["V"], ["V"]]);
    expect([g.get("A"), g.has("U"), g.get("V"), g.get("B")]).toEqual([2, false, 3, 1]);
  });
  // review of #1020 (2026-12-26): 音楽 was only there on one page (its が asked about) and asked about on another
  it("goes by the questions that ask about an item, not by those that only use it", () => {
    const tested = [["G", "音楽"], ["音楽"]], used = [["音楽"], []];
    expect(gradesFrom(tested, [false, true], used).get("音楽")).toBe(3);
    expect(gradesFrom(tested, [true, false], used).get("音楽")).toBe(1);
    expect(gradesFrom(tested, [true, null], used).get("音楽")).toBe(3); // (the one that asks was skipped)
  });
});

describe("scheduleMemory", () => {
  const now = new Date("2026-12-14T10:00:00Z");
  const day = 86_400_000;
  it("puts a new item a few days off after Good", async () => {
    const m = await scheduleMemory(null, 3, now);
    const days = (new Date(m.due_at).getTime() - now.getTime()) / day;
    expect(days).toBeGreaterThanOrEqual(2);
    expect(days).toBeLessThanOrEqual(8);
    expect(m.reps).toBe(1);
  });
  it("never brings an item back before the next day, even after Again", async () => {
    for (const g of [1, 2] as const) {
      const m = await scheduleMemory(null, g, now);
      expect(new Date(m.due_at).getTime() - now.getTime()).toBeGreaterThanOrEqual(day);
    }
    const good = await scheduleMemory(null, 3, now);
    const later = new Date(good.due_at);
    const again = await scheduleMemory(good.fsrs, 1, later);
    expect(new Date(again.due_at).getTime() - later.getTime()).toBeGreaterThanOrEqual(day);
    expect(again.lapses).toBe(1);
  });
  it("grows stability with each Good", async () => {
    const a = await scheduleMemory(null, 3, now);
    const b = await scheduleMemory(a.fsrs, 3, new Date(a.due_at));
    expect(b.stability).toBeGreaterThan(a.stability);
  });
});

describe("strengthOf", () => {
  it("weak, mid and strong by stability; weak just after Again", () => {
    expect(strengthOf(null)).toBe("weak");
    expect(strengthOf({ stability: 1, last_grade: 3 })).toBe("weak");
    expect(strengthOf({ stability: 30, last_grade: 1 })).toBe("weak");
    expect(strengthOf({ stability: 5, last_grade: 3 })).toBe("mid");
    expect(strengthOf({ stability: 12, last_grade: 2 })).toBe("strong");
  });
});

describe("missedFrom", () => {
  it("blames the one item a question is about, and in a sentence only what no other question got right", () => {
    expect([...missedFrom([["A"], ["A"], ["B", "C", "D"], ["C"], ["E"], ["F"]], [true, false, false, true, null, true])]).toEqual(["A", "B", "D"]);
  });
  it("blames what a page of Kappa's says it is about", () => {
    expect([...missedFrom([["A", "B", "C"], ["D"]], [false, true], [["B"], ["D"]])]).toEqual(["B"]);
  });
});

describe("the mark of a missed item", () => {
  const after = (days: [string, "right" | "wrong"][]) => days.reduce<ReturnType<typeof markAfter> | undefined>((m, [day, a]) => markAfter(m, a === "wrong", a === "right", day), undefined);
  it("goes after right answers on two different days in a row", () => {
    expect(after([["2026-12-01", "wrong"]])).toEqual({ missed_right: 0, missed_on: "2026-12-01" });
    expect(after([["2026-12-01", "wrong"], ["2026-12-02", "right"]])).toEqual({ missed_right: 1, missed_on: "2026-12-02" });
    expect(after([["2026-12-01", "wrong"], ["2026-12-02", "right"], ["2026-12-05", "right"]])).toEqual({ missed_right: null, missed_on: null });
  });
  it("counts a day once, and not the day of the mistake", () => {
    expect(after([["2026-12-01", "wrong"], ["2026-12-01", "right"]])?.missed_right).toBe(0);
    expect(after([["2026-12-01", "wrong"], ["2026-12-02", "right"], ["2026-12-02", "right"]])?.missed_right).toBe(1);
  });
  it("starts over with another mistake, and never comes from a right answer", () => {
    expect(after([["2026-12-01", "wrong"], ["2026-12-02", "right"], ["2026-12-03", "wrong"]])).toEqual({ missed_right: 0, missed_on: "2026-12-03" });
    expect(after([["2026-12-01", "right"]])).toEqual({ missed_right: null, missed_on: null });
  });
});
