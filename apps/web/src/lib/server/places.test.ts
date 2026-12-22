import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/auth";
import { currentPlace } from "@/lib/journey";
import { listCalls } from "./calls";
import { loadPlaceProgress } from "./places";
import { MAX_ROWS } from "./rows";
import { forgetSyllabus } from "./syllabus";

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
/** A stand-in for Supabase over tables in memory, answering at most MAX_ROWS rows at once as Supabase does. */
function session(tables: Record<string, Row[]>): Session {
  const query = (rows: Row[]): unknown => ({
    select: () => query(rows),
    eq: (col: string, v: unknown) => query(rows.filter((r) => !(col in r) || r[col] === v)),
    not: () => query(rows),
    order: () => query(rows),
    maybeSingle: async () => ({ data: rows[0] ?? null }),
    range: async (from: number, to: number) => ({ data: rows.slice(from, Math.min(to + 1, from + MAX_ROWS)) }),
    then: (done: (x: { data: Row[] }) => unknown) => done({ data: rows.slice(0, MAX_ROWS) }),
  });
  return { userId: "u", supabase: { from: (t: string) => query(tables[t] ?? []) } } as unknown as Session;
}

const call = { from: "kappa", about: "tea" };
const place = (n: number) => ({ id: `p${n}`, seq: n, number: n, scene_en: `Place ${n}`, rank: "n5", syllabus_towns: { number: 1, map: "pond", name_en: "Pond" } });
/** Two places; the first played again and again (`again` runs) before its lesson 3 is first finished. */
const student = (again: number) =>
  session({
    syllabus_version: [{ version: "v" }],
    syllabus_places: [place(1), place(2)],
    syllabus_content: [1, 2].map((n) => ({ place_id: `p${n}`, practice: null, call, syllabus_places: { seq: n, scene_en: `Place ${n}` } })),
    place_runs: [
      ...Array.from({ length: again }, (_, i) => ({ place_id: "p1", lesson: 1 + (i % 2) })),
      { place_id: "p1", lesson: 3 },
    ],
  });

describe("a student with more finished lessons than one answer holds", () => {
  beforeEach(() => forgetSyllabus());

  it("keeps the places finished after the first thousand", async () => {
    const progress = await loadPlaceProgress(student(MAX_ROWS), "n5");
    expect(progress[0].done.sort()).toEqual([1, 2, 3]);
    expect(currentPlace(progress)?.id).toBe("p2");
  });

  it("keeps the calls those places open", async () => {
    const many = session({
      syllabus_version: [{ version: "v" }],
      syllabus_content: [1, 2].map((n) => ({ place_id: `p${n}`, call, syllabus_places: { seq: n, scene_en: `Place ${n}` } })),
      place_runs: [...Array.from({ length: MAX_ROWS }, () => ({ place_id: "p1", lesson: 3 })), { place_id: "p2", lesson: 3 }],
    });
    expect((await listCalls(many)).map((c) => c.open)).toEqual([true, true]);
  });
});
