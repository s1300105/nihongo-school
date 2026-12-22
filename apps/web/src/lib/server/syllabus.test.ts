import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/auth";
import { forgetSyllabus, KEEP_MS, rankItems, syllabusPlaces } from "./syllabus";

vi.mock("server-only", () => ({}));

/** A stand-in for Supabase that counts its answers; `answer` gives the rows of a table (null: the read failed). */
function session(answer: (table: string) => unknown[] | null) {
  const reads: string[] = [];
  const query = (table: string) => {
    const q = {
      select: () => q,
      eq: () => q,
      order: () => q,
      range: () => q,
      then: (ok: (r: { data: unknown[] | null; error: unknown }) => unknown) => {
        reads.push(table);
        const data = answer(table);
        return Promise.resolve({ data, error: data ? null : "down" }).then(ok);
      },
    };
    return q;
  };
  return { s: { supabase: { from: query } } as unknown as Session, reads };
}
const items = [
  { code: "V1", kind: "word", how: null, syllabus_places: { seq: 1 } },
  { code: "K1", kind: "kana", how: "rule", syllabus_places: null },
];

describe("the syllabus kept on the server", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    forgetSyllabus();
  });
  afterEach(() => vi.useRealTimers());

  it("is read once for everyone, also when asked for at the same time, and again after a few minutes", async () => {
    const a = session(() => items);
    const b = session(() => items);
    const [x, y] = await Promise.all([rankItems(a.s, "n5"), rankItems(b.s, "n5")]);
    expect(x).toEqual([{ code: "V1", seq: 1, rule: false }, { code: "K1", seq: null, rule: true }]);
    expect(y).toEqual(x);
    expect([a.reads.length, b.reads.length]).toEqual([1, 0]);
    vi.advanceTimersByTime(KEEP_MS + 1);
    await rankItems(b.s, "n5");
    expect(b.reads).toHaveLength(1);
  });

  it("keeps each rank apart", async () => {
    const { s, reads } = session(() => items);
    await rankItems(s, "n5");
    await rankItems(s, "n4");
    expect(reads).toHaveLength(2);
  });

  it("does not keep a read that failed or came back empty", async () => {
    let rows: unknown[] | null = null;
    const { s } = session(() => rows);
    expect(await rankItems(s, "n5")).toEqual([]);
    rows = [];
    expect(await rankItems(s, "n5")).toEqual([]);
    rows = items;
    expect(await rankItems(s, "n5")).toHaveLength(2);
  });

  it("does not take every place for empty when only the content could not be read", async () => {
    let down = true;
    const place = { id: "p1", seq: 1, number: 1, scene_en: "The pond", rank: "n5", syllabus_towns: { number: 1, map: "n5-pond", name_en: "Kappa's Pond" } };
    const { s } = session((t) => (t === "syllabus_places" ? [place] : down ? null : [{ place_id: "p1" }]));
    expect(await syllabusPlaces(s)).toEqual([]);
    down = false;
    expect((await syllabusPlaces(s))[0]).toMatchObject({ id: "p1", hasContent: true, town: { number: 1, name: "Kappa's Pond" } });
  });
});
