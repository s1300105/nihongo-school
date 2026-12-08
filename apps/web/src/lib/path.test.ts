import { describe, expect, it } from "vitest";
import { addDays, buildPath, currentLesson, nextMissing, type PathSet } from "./path";

const unit = (id: string, position: number, lessons = 2) => ({ id, position, title: id, goal: `Goal ${id}`, focus: [], lessons });
const set = (id: string, unit_id: string | null, unit_lesson: number | null): PathSet => ({ id, code: id, title: id, material_type: "dialogue", unit_id, unit_lesson });

describe("buildPath", () => {
  const base = {
    units: [unit("U2", 2), unit("U1", 1)],
    sets: [set("A", "U1", 1), set("B", "U1", 2), set("C", "U2", 1), set("D", "U2", 2), set("X", null, null)],
    weekOf: new Map([
      ["A", "2026-11-16"],
      ["B", "2026-11-23"],
      ["C", "2026-12-07"],
      ["D", "2026-12-14"],
    ]),
    currentWeek: "2026-12-07",
    joinedWeek: "2026-11-01",
    progress: {
      prepDone: new Set(["A", "B", "C"]),
      practiced: new Set(["A", "B"]),
      attended: new Set(["A"]),
      cards: new Map([
        ["A", { total: 8, reviewed: 8 }],
        ["B", { total: 8, reviewed: 1 }],
      ]),
    },
  };

  it("lays out units in order, one lesson per set, numbered across the rank", () => {
    const units = buildPath(base);
    expect(units.map((u) => u.id)).toEqual(["U1", "U2"]);
    expect(units.flatMap((u) => u.items.map((x) => [x.number, x.set?.id, x.status]))).toEqual([
      [1, "A", "done"],
      [2, "B", "open"],
      [3, "C", "current"],
      [4, "D", "soon"],
    ]);
    expect(units.map((u) => u.state)).toEqual(["behind", "current"]);
    expect(currentLesson(units)?.set?.id).toBe("C");
    expect(nextMissing(units[0].items[1])).toBe("lesson");
  });

  it("shows empty lessons as locked, and future units ahead", () => {
    const units = buildPath({ ...base, units: [...base.units, unit("U3", 3, 3)] });
    expect(units[2].items.map((x) => x.status)).toEqual(["locked", "locked", "locked"]);
    expect(units[2].state).toBe("ahead");
    expect(units[2].items[0].number).toBe(5);
  });

  it("marks earlier sets from before the student arrived as optional", () => {
    const units = buildPath({ ...base, joinedWeek: "2026-12-01", progress: { ...base.progress, prepDone: new Set(), practiced: new Set(), attended: new Set(), cards: new Map() } });
    expect(units[0].items.map((x) => x.status)).toEqual(["before", "before"]);
  });

  it("adds this rank's weekly sets that sit in no unit", () => {
    const units = buildPath({ ...base, weekOf: new Map([...base.weekOf, ["X", "2026-11-30"]]) });
    expect(units[2]).toMatchObject({ id: "extra", extra: true });
    expect(units[2].items[0]).toMatchObject({ number: 5, status: "open" });
    expect(addDays("2026-12-07", -3)).toBe("2026-12-04");
  });
});
