import { describe, expect, it } from "vitest";
import { buildPath, livesToDo, nextLesson, nextMissing, type LiveBooking, type PathSet, type Progress } from "./path";

const unit = (id: string, position: number, lessons = 2) => ({ id, position, title: id, goal: `Goal ${id}`, focus: [], lessons });
const set = (id: string, unit_id: string | null, unit_lesson: number | null): PathSet => ({ id, code: id, title: id, material_type: "dialogue", unit_id, unit_lesson });
const done = (...ids: string[]): Progress => ({
  prepDone: new Set(ids),
  practiced: new Set(ids),
  cards: new Map(ids.map((id) => [id, { total: 4, reviewed: 4 }])),
  lives: [],
});
const live = (unitId: string, attended: boolean): LiveBooking => ({
  lessonId: `L-${unitId}`,
  unitId,
  startsAt: "2026-12-10T11:00:00Z",
  status: attended ? "approved" : "scheduled",
  teacher: "Sensei",
  meetingUrl: null,
  attended,
});

const units = [unit("U3", 3), unit("U1", 1), unit("U2", 2), unit("U4", 4)];
const sets = ["U1", "U2", "U3", "U4"].flatMap((u) => [set(`${u}a`, u, 1), set(`${u}b`, u, 2)]);
const statuses = (p: ReturnType<typeof buildPath>) => p.map((u) => [u.id, u.items.map((x) => x.status).join(","), u.live.state, u.state].join(" "));

describe("buildPath", () => {
  it("goes lesson by lesson, numbered across the rank, and opens a unit's Live when its lessons are done", () => {
    const p = { ...done("U1a", "U1b"), prepDone: new Set(["U1a", "U1b", "U2a"]) };
    const path = buildPath({ units, sets, progress: p });
    expect(statuses(path)).toEqual([
      "U1 done,done ready behind",
      "U2 current,locked locked current",
      "U3 locked,locked locked ahead",
      "U4 locked,locked locked ahead",
    ]);
    expect(path[1].items.map((x) => x.number)).toEqual([3, 4]);
    const next = nextLesson(path)!;
    expect([next.unit.id, next.lesson.set?.id, nextMissing(next.lesson)]).toEqual(["U2", "U2a", "practice"]);
    expect(livesToDo(path).map((u) => u.id)).toEqual(["U1"]);
  });

  it("does not wait for one Live, but waits when two are still to do", () => {
    const oneOwed = buildPath({ units, sets, progress: done("U1a", "U1b") });
    expect(nextLesson(oneOwed)?.lesson.status).toBe("current");

    const twoOwed = buildPath({ units, sets, progress: done("U1a", "U1b", "U2a", "U2b") });
    expect(statuses(twoOwed).slice(0, 3)).toEqual(["U1 done,done ready behind", "U2 done,done ready behind", "U3 waiting,locked locked current"]);

    // Booking one does not free the path; attending it does.
    const booked = buildPath({ units, sets, progress: { ...done("U1a", "U1b", "U2a", "U2b"), lives: [live("U1", false)] } });
    expect(booked[0].live).toMatchObject({ state: "booked", booking: { teacher: "Sensei" } });
    expect(nextLesson(booked)?.lesson.status).toBe("waiting");
    const attended = buildPath({ units, sets, progress: { ...done("U1a", "U1b", "U2a", "U2b"), lives: [live("U1", true)] } });
    expect(statuses(attended).slice(0, 3)).toEqual(["U1 done,done done done", "U2 done,done ready behind", "U3 current,locked locked current"]);
  });

  it("keeps a lesson without a set locked and goes past it", () => {
    const path = buildPath({ units, sets: sets.filter((s) => s.id !== "U1b"), progress: done("U1a") });
    expect(statuses(path).slice(0, 2)).toEqual(["U1 done,locked locked behind", "U2 current,locked locked current"]);
  });

  it("points at the first Live to do once every lesson is done", () => {
    const all = sets.map((s) => s.id);
    const path = buildPath({ units, sets, progress: { ...done(...all), lives: [live("U1", true), live("U2", true)] } });
    expect(nextLesson(path)).toBeNull();
    expect(path.map((u) => u.state)).toEqual(["done", "done", "current", "ahead"]);
  });
});
