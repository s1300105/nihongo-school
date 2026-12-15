import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import type { Memory } from "@/lib/memory";
import type { PlaceData } from "./place";
import { buildHomework, buildReview, HOMEWORK_MAX, HOMEWORK_MIN, HOMEWORK_SOLO, pickReview, REVIEW_MAX, REVIEW_MIN, reviewables } from "./review";
import { plain } from "./tiles";

// Tanuki's Market (town 2), built as the database stores it; the student has met everything in its first places.
let market: PlaceData[] = [];
let met: Set<string>;
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  const pictures = pictureCodes();
  const categories = wordCategories("n5");
  const { notes, grammarNotes, explanations } = notesFor("n5");
  for (const [t, n, f] of placeFiles("n5").filter(([t]) => t === 2)) {
    const p = places.find((x) => x.town === t && x.number === n)!;
    market.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { pictures, categories, notes, grammarNotes, explanations, kanaBefore: kanaBefore(places, p.seq) })).built });
  }
  market = market.sort((a, b) => a.seq - b.seq);
  // Met: every item of the first four market places, and everything taught before the market.
  met = new Set([
    ...places.filter((p) => p.seq < market[0].seq).flatMap((p) => p.items.map((i) => i.code)),
    ...market.slice(0, 4).flatMap((p) => [...p.content.words.map((w) => w.code), ...p.content.grammar.map((g) => g.code)]),
  ]);
}, 60000);

const now = new Date("2026-12-14T10:00:00Z");
const mem = (code: string, days: number, stability: number, extra: Partial<Memory> = {}): [string, Memory] => [
  code,
  { code, fsrs: {}, due_at: new Date(now.getTime() + days * 86_400_000).toISOString(), stability, reps: 2, lapses: 0, last_grade: 3, last_review_at: null, ...extra },
];

describe("pickReview", () => {
  it("takes the due items, most overdue first; a met item not in memory counts as due", () => {
    const memory = new Map([mem("A", -1, 5), mem("B", -5, 5), mem("C", 3, 5), mem("D", 1, 5)]);
    const { items, dueCount } = pickReview(["A", "B", "C", "D", "E"], memory, now);
    expect(dueCount).toBe(3);
    expect(items.slice(0, 3).map((x) => x.code)).toEqual(["E", "B", "A"]);
    expect(items.slice(0, 3).every((x) => x.due)).toBe(true);
  });
  it("at most ten due at once", () => {
    const codes = Array.from({ length: 25 }, (_, i) => `V${String(i).padStart(4, "0")}`);
    expect(pickReview(codes, new Map(), now).items).toHaveLength(REVIEW_MAX);
  });
  it("tops up to six with the nearest and the weakest when few are due", () => {
    const memory = new Map([mem("A", -1, 5), mem("B", 20, 40), mem("C", 2, 3), mem("D", 9, 1, { lapses: 4 }), mem("E", 30, 50), mem("F", 6, 8), mem("G", 15, 30)]);
    const { items, dueCount } = pickReview("ABCDEFG", memory, now);
    expect(dueCount).toBe(1);
    expect(items).toHaveLength(REVIEW_MIN);
    expect(items.filter((x) => !x.due).map((x) => x.code)).toEqual(expect.arrayContaining(["C", "D", "F"]));
    expect(items.map((x) => x.code)).not.toContain("E");
  });
  it("names how well each is held", () => {
    const memory = new Map([mem("A", -1, 1), mem("B", -1, 5), mem("C", -1, 20), mem("D", -1, 20, { last_grade: 1 })]);
    const s = Object.fromEntries(pickReview("ABCDE", memory, now).items.map((x) => [x.code, x.strength]));
    expect(s).toEqual({ A: "weak", B: "mid", C: "strong", D: "weak", E: "weak" });
  });
});

describe("buildReview", () => {
  const review = (strength: "weak" | "mid" | "strong", seed = 1, gated = false) => {
    const stability = { weak: 1, mid: 5, strong: 20 }[strength];
    const memory = new Map([...met].map((c) => mem(c, -1, stability)));
    return buildReview({ places: market, met, memory, now, seed, gated });
  };

  it("asks one exercise per item, each testing that item, with a note for a mistake", () => {
    const r = review("weak");
    const main = r.exercises.filter((x) => x.kind !== "fix");
    expect(main.length).toBe(r.items.length);
    expect(main.length).toBeGreaterThanOrEqual(REVIEW_MIN);
    expect(main.length).toBeLessThanOrEqual(REVIEW_MAX);
    r.items.forEach((it, i) => {
      expect(r.tested[i]).toEqual([it.code]);
      expect(r.notes[i]).toBeTruthy();
    });
  });

  it("recognition while weak, a choice to produce when middling, writing when strong", () => {
    const kinds = (strength: "weak" | "mid" | "strong") => {
      const out = new Map<string, Set<string>>();
      for (let seed = 1; seed <= 12; seed++) {
        const r = review(strength, seed);
        r.items.forEach((it, i) => {
          const x = r.exercises[i];
          const k = x.kind === "choice" ? `choice:${x.label}` : x.kind === "type" && x.listen ? "type:listen" : x.kind;
          out.set(it.kind, new Set([...(out.get(it.kind) ?? []), k]));
        });
      }
      return out;
    };
    const weak = kinds("weak");
    expect([...weak.get("word")!].every((k) => ["choice:What does this mean?", "picture", "listen"].includes(k))).toBe(true);
    expect([...(weak.get("grammar") ?? [])].every((k) => k === "choice:What does this mean?")).toBe(true);
    const mid = kinds("mid");
    expect([...mid.get("word")!].every((k) => ["fill", "choice:How do you read the highlighted word?", "truefalse", "choice:What does this mean?"].includes(k))).toBe(true);
    expect([...(mid.get("grammar") ?? [])].every((k) => ["fill", "build"].includes(k))).toBe(true);
    const strong = kinds("strong");
    expect(strong.get("word")!.has("type")).toBe(true);
    expect(strong.get("word")!.has("type:listen")).toBe(true);
    expect([...(strong.get("grammar") ?? [])].every((k) => ["build", "spot"].includes(k))).toBe(true);
  });

  it("uses only words the student has met, in options and in sentences", () => {
    const { words } = reviewables(market);
    const unmet = [...words.values()].filter((w) => !met.has(w.code));
    expect(unmet.length).toBeGreaterThan(0);
    for (let seed = 1; seed <= 10; seed++) {
      for (const strength of ["weak", "mid", "strong"] as const) {
        const r = review(strength, seed);
        const text = JSON.stringify(r.exercises);
        for (const w of unmet) if (w.label.length > 1 && !met.has(w.code)) expect(text.includes(`"${w.label}"`)).toBe(false);
        for (const s of r.sentences) expect(s.words.every((c) => met.has(c))).toBe(true);
      }
    }
  });

  it("ends with two or three sentences of Kappa's homework, each testing what its mistake is about", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const r = review("weak", seed);
      const hw = r.exercises.map((x, i) => ({ x, i })).filter(({ x }) => x.kind === "fix");
      expect(hw.length).toBeGreaterThanOrEqual(HOMEWORK_MIN);
      expect(hw.length).toBeLessThanOrEqual(HOMEWORK_MAX);
      expect(r.exercises.slice(-hw.length).every((x) => x.kind === "fix")).toBe(true);
      for (const { i } of hw) expect(r.tested[i].length).toBeGreaterThan(0);
    }
  });

  it("each homework sentence is a written one the student can read, with three sentences to pick from and a reason", () => {
    const all = new Set([...met, ...market.flatMap((p) => [...p.content.words.map((w) => w.code), ...p.content.grammar.map((g) => g.code)])]);
    const written = market.flatMap((p) => p.content.homework ?? []);
    expect(written.length).toBeGreaterThan(10);
    const shown = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      for (const m of [met, all]) {
        const memory = new Map([...m].map((c, i) => mem(c, -1 - ((i * 7 + seed * 13) % 11), 1 + (seed % 3) * 8)));
        const r = buildReview({ places: market, met: m, memory, now, seed, gated: false });
        for (const x of r.exercises) {
          if (x.kind !== "fix") continue;
          shown.add(x.right);
          const h = written.find((y) => y.ja === x.right)!;
          // Only sentences whose words the student has met.
          expect(h.words.every((c) => m.has(c))).toBe(true);
          // Kappa's sentence differs from the right one in the wrong piece only, and the fix puts it right.
          const broken = x.parts.map((p) => p.text).join("");
          expect(plain(broken)).not.toBe(plain(x.right));
          expect(x.parts[x.wrong].tile).toBe(true);
          expect(plain(x.parts.map((p, k) => (k === x.wrong ? x.fix : p.text)).join(""))).toBe(plain(x.right));
          // Three sentences to pick from: the right correction (the answer), the other one, and Kappa's as it is.
          expect(x.options).toHaveLength(3);
          expect(x.options[x.answer]).toEqual({ piece: x.fix });
          expect(x.options.filter((o) => o.asIs)).toEqual([{ piece: x.parts[x.wrong].text, asIs: true }]);
          expect(new Set(x.options.map((o) => o.piece)).size).toBe(3);
          expect(x.why).toBe(h.why);
          expect(x.why).not.toMatch(/[{}|]/);
        }
      }
    }
    expect(shown.size).toBeGreaterThan(5);
  });

  it("every written homework sentence has its mistake in one tappable piece", () => {
    for (const h of market.flatMap((p) => p.content.homework ?? [])) {
      expect(h.parts[h.wrong].tile).toBe(true);
      expect(h.parts[h.wrong].text).not.toBe(h.fix);
      expect(h.codes.length).toBeGreaterThan(0);
      expect(plain(h.parts.map((p, k) => (k === h.wrong ? h.fix : p.text)).join(""))).toBe(plain(h.ja));
    }
  });

  it("gives no homework and cuts no sentence into pieces while kana are still being learned", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const r = review("mid", seed, true);
      expect(r.exercises.some((x) => x.kind === "fill" || x.kind === "spot" || x.kind === "fix")).toBe(false);
      expect(r.exercises.some((x) => x.kind === "choice" && x.label === "How do you read the highlighted word?")).toBe(false);
      expect(r.exercises.some((x) => x.kind === "type" && x.before !== undefined)).toBe(false);
    }
  });
});

describe("buildHomework (Kappa's homework on its own)", () => {
  it("marks right or wrong first only when every item the mistake is about is known well, and Kappa is sometimes right", () => {
    let graded = 0;
    let handedRight = 0;
    for (let seed = 1; seed <= 30; seed++) {
      // strong: long stability, last answered well
      const strong = new Map([...met].map((c) => mem(c, 5, 40)));
      for (const x of buildHomework({ places: market, met, memory: strong, now, seed, gated: false }).exercises) {
        if (x.kind !== "fix") continue;
        const codes = market.flatMap((p) => p.content.homework ?? []).find((h) => h.ja === x.right)!.codes;
        expect(!!x.grade).toBe(codes.every((c) => strong.has(c)));
        if (!x.grade) continue;
        graded += 1;
        if (x.grade.handedRight) handedRight += 1;
      }
      const weak = new Map([...met].map((c) => mem(c, -1, 1)));
      for (const x of buildHomework({ places: market, met, memory: weak, now, seed, gated: false }).exercises) if (x.kind === "fix") expect(x.grade).toBeUndefined();
    }
    expect(graded).toBeGreaterThan(20);
    expect(handedRight).toBeGreaterThan(0);
    expect(handedRight).toBeLessThan(graded);
  });

  it("gives up to five sentences, all homework, each testing what its mistake is about, and differs by seed", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      const memory = new Map([...met].map((c, i) => mem(c, (i % 9) - 4, 1 + (i % 4) * 6)));
      const hw = buildHomework({ places: market, met, memory, now, seed, gated: false });
      expect(hw.exercises.length).toBeGreaterThanOrEqual(HOMEWORK_MIN);
      expect(hw.exercises.length).toBeLessThanOrEqual(HOMEWORK_SOLO);
      expect(hw.exercises.every((x) => x.kind === "fix")).toBe(true);
      expect(hw.tested).toHaveLength(hw.exercises.length);
      for (const t of hw.tested) expect(t.length).toBeGreaterThan(0);
      expect(new Set(hw.exercises.map((x) => (x.kind === "fix" ? x.right : ""))).size).toBe(hw.exercises.length);
      seen.add(JSON.stringify(hw.exercises.map((x) => (x.kind === "fix" ? x.right : ""))));
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("gives none while kana are still being learned", () => {
    const hw = buildHomework({ places: market, met, memory: new Map(), now, seed: 3, gated: true });
    expect(hw.exercises).toHaveLength(0);
  });
});
