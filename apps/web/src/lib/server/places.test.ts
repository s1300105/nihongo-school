import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/auth";
import { currentPlace } from "@/lib/journey";
import { loadPlaceReview } from "./admin-pages";
import { listCalls } from "./calls";
import { loadPlaceLesson, loadPlaceProgress, loadTrialLesson, newcomerOf } from "./places";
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
  return { userId: "u", supabase: { from: (t: string) => query(tables[t] ?? []), rpc: async () => ({ data: { "語10です。": 2 } }) } } as unknown as Session;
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

describe("the admins' check of a place", () => {
  beforeEach(() => forgetSyllabus());

  it("shows the very questions the lessons open with, for a student with a history", async () => {
    const word = (n: number, i: number) => ({ code: `V${n}${i}`, label: `語${n}${i}`, reading: `ご${n}${i}`, meaning: `word ${n}${i}`, ja: `語${n}${i}です。`, en: `It is word ${n}${i}.`, tier: "use", lesson: 1 + (i % 2) });
    const content = (n: number) => {
      const words = Array.from({ length: 6 }, (_, i) => word(n, i));
      return { words, grammar: [], dialogue: [], sentences: words.map((w) => ({ ja: w.ja, en: w.en, words: [w.code], grammar: [], tiles: [w.label, "です"], accepted: [] })) };
    };
    const s = session({
      syllabus_version: [{ version: "v" }],
      syllabus_places: [place(2), place(1)], // (the first is the one the page reads by its id)
      syllabus_content: [1, 2].map((n) => ({ place_id: `p${n}`, practice: null, content: content(n), syllabus_places: { seq: n, rank: "n5", scene_en: "", syllabus_towns: { name_en: "Pond" } } })),
      syllabus_items: [1, 2].flatMap((n) => content(n).words.map((w) => ({ code: w.code, kind: "word", how: null, rank: "n5", syllabus_places: { seq: n } }))),
      item_exposures: content(1).words.map((w, i) => ({ code: w.code, seen: i + 1, student_id: "u", rank: "n5" })),
      item_memory: [],
      place_runs: [{ place_id: "p2", lesson: 1, student_id: "u" }],
    });
    const review = (await loadPlaceReview(s, "p2", { student: "u" }))!;
    expect([...review.lessons.keys()]).toEqual([1, 2, 3]);
    for (const [n, shown] of review.lessons) {
      const played = (await loadPlaceLesson(s, "p2", n))!;
      expect(shown.exercises.length).toBeGreaterThan(0);
      expect(shown.exercises).toEqual(played.exercises);
      // (what is counted when it ends: the course's own sentences)
      expect(played.sentences.length).toBeGreaterThan(0);
      for (const ja of played.sentences) expect(ja).toMatch(/^語\d\dです。$/);
    }
    expect(review.lessons.get(1)!.plays).toBe(1);
    // The first time and played again can both be seen and tried whatever this account has finished.
    for (const [as, plays] of [["new", 0], ["again", 1]] as const) {
      const viewer = newcomerOf(as)!;
      const seen = (await loadPlaceReview(s, "p2", viewer))!;
      expect([...seen.lessons.values()].map((l) => l.plays)).toEqual([plays, plays, plays]);
      expect((await loadTrialLesson(s, "p2", 1, viewer))!.exercises).toEqual(seen.lessons.get(1)!.exercises);
    }
    expect(newcomerOf("me")).toBeNull();
  });
});
