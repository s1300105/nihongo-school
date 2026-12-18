import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import type { PlaceData } from "./place";
import { isGraded } from "./build";
import { GATE_LINES } from "@/lib/speech";
import { buildGate, GATE_PARTS, GATE_TOTAL, scoreGate, spread, weightOf } from "./gate";

// Every N5 place, built as the database stores it.
let all: PlaceData[] = [];
let problems: string[] = [];
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  const last = Math.max(...places.map((p) => p.seq));
  for (const list of Object.values(GATE_LINES.n5))
    for (const [ja] of list) for (const p of (await tag(ja, last + 1)).problems) problems.push(`${ja}: ${JSON.stringify(p)}`);
  const pictures = pictureCodes();
  const categories = wordCategories("n5");
  const { notes, grammarNotes, explanations } = notesFor("n5");
  for (const [t, n, f] of placeFiles("n5")) {
    const p = places.find((x) => x.town === t && x.number === n)!;
    all.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { pictures, categories, notes, grammarNotes, explanations, kanaBefore: kanaBefore(places, p.seq) })).built });
  }
  all = all.sort((a, b) => a.seq - b.seq);
}, 120000);

describe("the tengu's gate", () => {
  it("has 30 graded questions, 10 in each part, none spoken or typed", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const g = buildGate({ places: all, memory: new Map(), seed });
      expect(g.exercises).toHaveLength(GATE_TOTAL);
      expect(g.exercises.every(isGraded)).toBe(true);
      expect(g.exercises.some((x) => x.kind === "say" || x.kind === "type")).toBe(false);
      for (const p of Object.keys(GATE_PARTS) as (keyof typeof GATE_PARTS)[]) expect(g.parts.filter((x) => x === p)).toHaveLength(GATE_PARTS[p].count);
      expect(g.tested.every((t) => t.length > 0)).toBe(true);
      expect(g.exercises.filter((x) => x.kind === "listen")).toHaveLength(5);
    }
  });

  it("asks about every town", () => {
    const g = buildGate({ places: all, memory: new Map(), seed: 7 });
    const townOfCode = new Map<string, number>();
    for (const p of all) for (const w of p.content.words) if (!townOfCode.has(w.code)) townOfCode.set(w.code, Math.ceil(p.seq / 9));
    const towns = new Set(g.tested.filter((_, i) => g.parts[i] === "words").flat().map((c) => townOfCode.get(c)));
    expect(towns.size).toBe(8);
  });

  it("is the same test for the same seed", () => {
    const a = buildGate({ places: all, memory: new Map(), seed: 9 });
    const b = buildGate({ places: all, memory: new Map(), seed: 9 });
    expect(a.tested).toEqual(b.tested);
  });

  it("asks weak items more often", () => {
    expect(weightOf({ stability: 0.5, last_grade: 1, lapses: 3 })).toBeGreaterThan(weightOf({ stability: 30, last_grade: 3, lapses: 0 }));
    let rand = 1;
    const next = () => ((rand = (rand * 16807) % 2147483647) / 2147483647);
    let weakFirst = 0;
    for (let i = 0; i < 400; i++) if (spread(new Map([[1, ["weak", "strong"]]]), 1, (x) => (x === "weak" ? 3 : 1), next)[0] === "weak") weakFirst++;
    expect(weakFirst).toBeGreaterThan(260);
  });

  it("has the tengu say only what N5 has taught", () => {
    expect(problems).toEqual([]);
  });

  it("scores by part", () => {
    expect(scoreGate(["words", "words", "grammar", "reading"], [true, false, true, null])).toEqual({ words: 1, grammar: 1, reading: 0 });
  });
});
