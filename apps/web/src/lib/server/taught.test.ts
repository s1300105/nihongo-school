import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/auth";
import { taughtBefore } from "./taught";
import { MAX_ROWS } from "./rows";
import { forgetSyllabus } from "./syllabus";

vi.mock("server-only", () => ({}));

/** A stand-in for Supabase: the syllabus items in a list, answering at most MAX_ROWS rows at once as Supabase does. */
type Item = { rank: string; code: string; seq: number };
function session(items: Item[]): Session {
  const query = (rows: Item[]) => ({
    select: () => query(rows),
    maybeSingle: async () => ({ data: { version: "v1" } }),
    eq: (_: string, rank: string) => query(rows.filter((r) => r.rank === rank)),
    order: () => query([...rows].sort((a, b) => a.code.localeCompare(b.code))),
    range: async (from: number, to: number) => ({
      data: rows.slice(from, Math.min(to + 1, from + MAX_ROWS)).map((r) => ({ code: r.code, syllabus_places: { seq: r.seq } })),
    }),
  });
  return { supabase: { from: () => query(items) } } as unknown as Session;
}
beforeEach(forgetSyllabus);
const n5 = Array.from({ length: 1200 }, (_, i) => ({ rank: "n5", code: `V${String(i).padStart(4, "0")}`, seq: 1 + (i % 72) }));
const n4 = [1, 2, 3].map((seq) => ({ rank: "n4", code: `V900${seq}`, seq }));

describe("taughtBefore", () => {
  it("at N4, holds every N5 item (more than one answer's worth) and the N4 places before this one", async () => {
    const taught = await taughtBefore(session([...n5, ...n4]), "n4", 3);
    expect(taught.size).toBe(1200 + 2);
    expect(taught.has("V9002")).toBe(true);
    expect(taught.has("V9003")).toBe(false);
  });

  it("at N5, holds only the places before this one", async () => {
    const taught = await taughtBefore(session([...n5, ...n4]), "n5", 2);
    expect(taught.size).toBe(n5.filter((x) => x.seq === 1).length);
    expect([...taught].some((c) => c.startsWith("V900"))).toBe(false);
  });
});
