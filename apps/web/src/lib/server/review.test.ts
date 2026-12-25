import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/auth";
import { loadMetWords } from "./places";
import { loadMemoryState, reviewDue } from "./review";
import { MAX_ROWS } from "./rows";
import { forgetSyllabus } from "./syllabus";

/** What each rank's gate says ("review": it waits for one after a failed test). */
let gates: Record<string, string> = {};
vi.mock("server-only", () => ({}));
vi.mock("./gate", async (original) => ({ ...(await original<typeof import("./gate")>()), gateState: async (_: unknown, rank: string) => gates[rank] ?? "closed" }));

type Row = Record<string, unknown>;
/** A stand-in for Supabase over tables in memory, answering at most MAX_ROWS rows at once as Supabase does. */
function session(tables: Record<string, Row[]>): Session {
  const query = (rows: Row[]): unknown => ({
    select: () => query(rows),
    eq: (col: string, v: unknown) => query(rows.filter((r) => !(col in r) || r[col] === v)),
    in: (col: string, vs: unknown[]) => query(rows.filter((r) => vs.includes(r[col]))),
    gt: (col: string, v: number) => query(rows.filter((r) => (r[col] as number) > v)),
    order: () => query(rows),
    limit: () => query(rows),
    maybeSingle: async () => ({ data: rows[0] ?? null }),
    range: async (from: number, to: number) => ({ data: rows.slice(from, Math.min(to + 1, from + MAX_ROWS)) }),
    then: (done: (x: { data: Row[] }) => unknown) => done({ data: rows.slice(0, MAX_ROWS) }),
  });
  return { userId: "u", supabase: { from: (t: string) => query(tables[t] ?? []) } } as unknown as Session;
}

const DAY = 86_400_000;
const codes = (rank: string, n: number) => Array.from({ length: n }, (_, i) => `V${rank === "n5" ? 0 : 9}${String(i).padStart(3, "0")}`);
/** A student who has met `n` words of each rank, all due (`late`) or none. */
function student(ranks: Record<string, { n: number; late: boolean }>, instead: Record<string, Row[]> = {}): Session {
  const all = Object.entries(ranks).flatMap(([rank, x]) => codes(rank, x.n).map((code) => ({ rank, code, late: x.late })));
  return session({
    item_exposures: all.map((x) => ({ rank: x.rank, code: x.code, seen: 3 })),
    item_memory: all.map((x) => ({ rank: x.rank, code: x.code, due_at: new Date(Date.now() + (x.late ? -DAY : DAY)).toISOString() })),
    syllabus_items: all.map((x) => ({ rank: x.rank, code: x.code, kind: "word", how: null })),
    syllabus_version: [{ version: "v1" }],
    syllabus_places: Object.keys(ranks).map((rank) => ({ id: rank, rank, seq: 1, number: 1, scene_en: "", syllabus_towns: { number: 1, map: null, name_en: "" } })),
    syllabus_content: Object.keys(ranks).map((rank) => ({
      place_id: rank,
      "syllabus_places.rank": rank,
      syllabus_places: { rank, seq: 1 },
      content: { words: codes(rank, ranks[rank].n).map((code) => ({ code, label: code })), grammar: [], sentences: [] },
    })),
    ...instead,
  });
}

beforeEach(() => {
  forgetSyllabus();
  gates = {};
});

describe("the rank of a review and a speed round", () => {
  it("is N4 for a student with N5 behind them and N4 due (889 and 359 items)", async () => {
    const s = student({ n5: { n: 889, late: false }, n4: { n: 359, late: true } });
    const st = await loadMemoryState(s);
    expect([st?.rank, st?.met.size, st?.memory.size, st?.places.length]).toEqual(["n4", 359, 359, 1]);
    const met = await loadMetWords(s);
    expect([met?.rank, met?.words.length]).toEqual(["n4", 359]);
  });

  it("is N5 again when N5 is what is due", async () => {
    const s = student({ n5: { n: 889, late: true }, n4: { n: 359, late: false } });
    expect((await loadMemoryState(s))?.rank).toBe("n5");
    expect((await loadMetWords(s))?.rank).toBe("n5");
  });

  it("still gives a review when the syllabus cannot be read", async () => {
    const s = student({ n5: { n: 20, late: true }, n4: { n: 9, late: true } }, { syllabus_items: [] });
    expect((await loadMemoryState(s))?.rank).toBe("n5");
  });

  it("is N4 for a student who started there", async () => {
    expect((await loadMemoryState(student({ n4: { n: 20, late: false } })))?.rank).toBe("n4");
  });
});

describe("choosing the other rank", () => {
  const both = () => student({ n5: { n: 168, late: true }, n4: { n: 151, late: true } });

  it("offers N4 while more of N5 is due, and reviews it when chosen", async () => {
    expect(await reviewDue(both())).toMatchObject({ rank: "n5", due: 168, others: [{ rank: "n4", due: 151 }] });
    expect(await loadMemoryState(both(), "n4")).toMatchObject({ rank: "n4", others: [{ rank: "n5", due: 168 }] });
  });

  it("puts the rank whose gate waits first, and still offers the other", async () => {
    gates = { n4: "review" };
    expect(await reviewDue(both())).toMatchObject({ rank: "n4", others: [{ rank: "n5", due: 168 }] });
    expect((await loadMemoryState(both(), "n5"))?.rank).toBe("n5");
  });

  it("offers and takes only a rank with something due", async () => {
    const s = student({ n5: { n: 30, late: true }, n4: { n: 20, late: false } });
    expect((await reviewDue(s))?.others).toEqual([]);
    for (const want of ["n4", "n1", "x"]) expect((await loadMemoryState(s, want))?.rank).toBe("n5");
  });
});

describe("what the practice page says is due", () => {
  it("counts what a failed test at the gate missed, though its time has not come, as the review does", async () => {
    for (const rank of ["n5", "n4"]) {
      const missed = { gate_runs: [{ rank, passed: false, missed: codes(rank, 1) }] };
      forgetSyllabus();
      gates = {};
      expect(await reviewDue(student({ [rank]: { n: 20, late: false } }, missed))).toMatchObject({ rank, due: 0 });
      gates = { [rank]: "review" };
      expect(await reviewDue(student({ [rank]: { n: 20, late: false } }, missed))).toMatchObject({ rank, due: 1 });
    }
  });
});
