import { describe, expect, it } from "vitest";
import { N5_TOWNS } from "@/lib/journey";
import { ARRIVAL_LINES } from "@/lib/speech";
import { offlineTagger } from "@/lib/syllabus/offline";

describe("what a town's host says on arriving", () => {
  it("is said by the town's host, for every town after the first", () => {
    for (const t of N5_TOWNS.slice(1)) expect(ARRIVAL_LINES[t.number]?.who).toBe(t.host);
    expect(ARRIVAL_LINES[1]).toBeUndefined();
  });

  it("uses only what is learned before the town's first place", async () => {
    const { tag, places } = await offlineTagger("n5");
    const problems: string[] = [];
    for (const [n, { lines }] of Object.entries(ARRIVAL_LINES)) {
      const first = Math.min(...places.filter((p) => p.town === Number(n)).map((p) => p.seq));
      for (const [ja, en] of lines) {
        expect(en.length).toBeGreaterThan(0);
        for (const p of (await tag(ja, first)).problems) problems.push(`town ${n} ${ja}: ${JSON.stringify(p)}`);
      }
    }
    expect(problems).toEqual([]);
  }, 120000);
});
