import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { N4_TOWNS, N5_TOWNS } from "@/lib/journey";
import { ARRIVAL_LINES, ARRIVAL_LINES_N4, LINE_SAY, speechLines } from "@/lib/speech";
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

describe("what an N4 town's guest says on arriving", () => {
  it("is said by the town's guest, in every town (the first too: the region begins there)", () => {
    for (const t of N4_TOWNS) expect(ARRIVAL_LINES_N4[t.number]?.who).toBe(t.host);
  });

  it("is nihongo-content's lines (content/syllabus/n4/scenes.json)", () => {
    const file = new URL("../../../../content/syllabus/n4/scenes.json", import.meta.url);
    const { arrival } = JSON.parse(readFileSync(file, "utf8")) as { arrival: Record<string, { who: string; lines: [string, string][] }> };
    expect(Object.fromEntries(Object.entries(ARRIVAL_LINES_N4).map(([n, a]) => [n, { who: a.who, lines: a.lines }]))).toEqual(arrival);
  });

  it("uses only what is learned before the town's first place", async () => {
    const { tag, places } = await offlineTagger("n4");
    const problems: string[] = [];
    for (const [n, { lines }] of Object.entries(ARRIVAL_LINES_N4)) {
      const first = Math.min(...places.filter((p) => p.town === Number(n)).map((p) => p.seq));
      for (const [ja] of lines) for (const p of (await tag(ja, first)).problems) problems.push(`town ${n} ${ja}: ${JSON.stringify(p)}`);
    }
    expect(problems).toEqual([]);
  }, 120000);

  it("reads 町 alone as まち where the voice would say ちょう", () => {
    const lines = speechLines([]);
    for (const [text, say] of Object.entries(LINE_SAY)) {
      expect(lines.filter((l) => l.text === text).map((l) => l.say)).toContain(say);
      expect(say.replace(/まち/g, "町")).toBe(text);
    }
  });
});
