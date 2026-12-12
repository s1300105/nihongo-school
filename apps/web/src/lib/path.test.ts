import { describe, expect, it } from "vitest";
import { buildPath, nextLesson, type PathSet, type Progress, talksToHave } from "./path";

const unit = (id: string, position: number, lessons = 2) => ({ id, position, title: id, goal: `Goal ${id}`, focus: [], lessons });
const set = (id: string, unit_id: string | null, unit_lesson: number | null): PathSet => ({ id, code: id, title: id, material_type: "dialogue", unit_id, unit_lesson });
const progress = (parts: Record<string, number[]>, talks: string[] = []): Progress => ({
  parts: new Map(Object.entries(parts).map(([k, v]) => [k, new Set(v)])),
  talks: new Set(talks),
});

const units = [unit("U3", 3), unit("U1", 1), unit("U2", 2)];
const sets = ["U1", "U2", "U3"].flatMap((u) => [set(`${u}a`, u, 1), set(`${u}b`, u, 2)]);
const statuses = (p: ReturnType<typeof buildPath>) => p.map((u) => [u.id, u.items.map((x) => `${x.status}${x.parts}`).join(","), u.talk.state, u.state].join(" "));

describe("buildPath", () => {
  it("goes lesson by lesson in unit order, and opens a unit's talk when its lessons are done", () => {
    const path = buildPath({ units, sets, progress: progress({ U1a: [1, 2, 3], U1b: [1, 2, 3], U2a: [1] }) });
    expect(statuses(path)).toEqual(["U1 done3,done3 ready done", "U2 current1,locked0 locked current", "U3 locked0,locked0 locked ahead"]);
    expect(path[1].items.map((x) => x.number)).toEqual([3, 4]);
    const next = nextLesson(path)!;
    expect([next.unit.id, next.lesson.set?.id, next.lesson.nextPart]).toEqual(["U2", "U2a", 2]);
    expect(talksToHave(path).map((u) => u.id)).toEqual(["U1"]);
  });

  it("a finished talk is done; it never holds the path", () => {
    const path = buildPath({ units, sets, progress: progress({ U1a: [1, 2, 3], U1b: [1, 2, 3] }, ["U1"]) });
    expect(path[0].talk.state).toBe("done");
    expect(nextLesson(path)?.lesson.set?.id).toBe("U2a");
  });

  it("parts can be played in any order; the next is the first not done", () => {
    const path = buildPath({ units, sets, progress: progress({ U1a: [2] }) });
    expect(path[0].items[0].nextPart).toBe(1);
    expect(path[0].items[0].parts).toBe(1);
  });

  it("with everything open (the trial), later lessons can be played and every talk is open", () => {
    const path = buildPath({ units, sets: sets.filter((s) => s.id !== "U2b"), progress: progress({ U1a: [1, 2, 3] }), openAll: true });
    expect(statuses(path)).toEqual(["U1 done3,current0 ready current", "U2 open0,locked0 ready ahead", "U3 open0,open0 ready ahead"]);
    expect(nextLesson(path)?.lesson.set?.id).toBe("U1b");
  });

  it("a lesson with no set yet holds the path there", () => {
    const path = buildPath({ units, sets: sets.filter((s) => s.id !== "U1b"), progress: progress({ U1a: [1, 2, 3] }) });
    expect(statuses(path)[0]).toBe("U1 done3,locked0 locked ahead");
    expect(nextLesson(path)).toBeNull();
  });
});
