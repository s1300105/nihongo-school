import { describe, expect, it } from "vitest";
import { addDays, buildRoadmap, nextMissing } from "./roadmap";

const set = (id: string) => ({ id, code: id, title: `Set ${id}`, material_type: "dialogue" });

describe("buildRoadmap", () => {
  const base = {
    currentWeek: "2026-12-07",
    firstWeek: "2026-11-16",
    upcomingWeeks: 2,
    schedule: [
      { week: "2026-11-16", set: set("A") },
      { week: "2026-11-23", set: set("B") },
      // 11-30 has nothing scheduled
      { week: "2026-12-07", set: set("C") },
      { week: "2026-12-14", set: null }, // scheduled but not published
    ],
    prepDone: new Set(["A", "B", "C"]),
    practiced: new Set(["A", "B"]),
    attended: new Set(["A"]),
    cards: new Map([
      ["A", { total: 8, reviewed: 8 }],
      ["B", { total: 8, reviewed: 5 }],
    ]),
  };

  it("lists past sets, this week and the coming weeks", () => {
    const nodes = buildRoadmap(base);
    expect(nodes.map((n) => [n.week, n.status, n.doneCount])).toEqual([
      ["2026-11-16", "done", 4],
      ["2026-11-23", "partial", 2],
      ["2026-12-07", "current", 1],
      ["2026-12-14", "upcoming", 0],
      ["2026-12-21", "upcoming", 0],
    ]);
  });

  it("tells when an upcoming set opens and what is missing", () => {
    const nodes = buildRoadmap(base);
    expect(nodes[3].opensOn).toBe("2026-12-11");
    expect(nextMissing(nodes[1])).toBe("lesson");
    expect(nextMissing(nodes[0])).toBeNull();
  });

  it("leaves out weeks before the student started", () => {
    const nodes = buildRoadmap({ ...base, firstWeek: "2026-11-30" });
    expect(nodes[0].week).toBe("2026-12-07");
    expect(addDays("2026-12-07", -3)).toBe("2026-12-04");
  });
});
