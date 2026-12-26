import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { gradesFrom, type Memory } from "@/lib/memory";
import type { PlaceData } from "./place";
import { NO_MISTAKE, NOTEBOOK, PAGES } from "./notebook";
import { BOX } from "./boxes";
import { askForm, buildReview, leftAfter, pickRank, pickReview, REVIEW_MAX, REVIEW_MIN, reviewables } from "./review";
import { plain } from "./tiles";

// Tanuki's Market (town 2), built as the database stores it; the student has met everything in its first places.
let market: PlaceData[] = [];
let met: Set<string>;
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  const pictures = pictureCodes();
  const categories = wordCategories("n5");
  const { notes, grammarNotes, explanations, kanjiReadings } = notesFor("n5");
  for (const [t, n, f] of placeFiles("n5").filter(([t]) => t === 2)) {
    const p = places.find((x) => x.town === t && x.number === n)!;
    market.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { pictures, categories, notes, grammarNotes, explanations, kanjiReadings, kanaBefore: kanaBefore(places, p.seq) })).built });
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
  // While kana are being learned (gated), one question per item; else Kappa's notebook.
  const review = (strength: "weak" | "mid" | "strong", seed = 1, gated = true) => {
    const stability = { weak: 1, mid: 5, strong: 20 }[strength];
    const memory = new Map([...met].map((c) => mem(c, -1, stability)));
    return buildReview({ places: market, met, memory, now, seed, gated });
  };

  it("while kana are learned: asks one exercise per item, each testing that item, with a note for a mistake", () => {
    const r = review("weak");
    const main = r.exercises;
    expect(main.length).toBe(r.items.length);
    expect(main.length).toBeGreaterThanOrEqual(REVIEW_MIN);
    expect(main.length).toBeLessThanOrEqual(REVIEW_MAX);
    r.items.forEach((it, i) => {
      expect(r.tested[i]).toEqual([it.code]);
      expect(r.notes[i]).toBeTruthy();
    });
  });

  it("while kana are learned: recognition while weak, a choice to produce when middling, writing when strong", () => {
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
    // (writing is not asked while kana are learned: a strong word gets the middling questions, never the weak ones)
    expect([...strong.get("word")!].some((k) => k.startsWith("type"))).toBe(false);
    expect([...strong.get("word")!].some((k) => k === "listen" || k === "picture")).toBe(false);
    expect([...(strong.get("grammar") ?? [])].every((k) => ["build", "spot"].includes(k))).toBe(true);
  });

  it("uses only words the student has met, in options and in sentences", () => {
    const { words } = reviewables(market);
    const unmet = [...words.values()].filter((w) => !met.has(w.code));
    expect(unmet.length).toBeGreaterThan(0);
    for (let seed = 1; seed <= 10; seed++) {
      for (const strength of ["weak", "mid", "strong"] as const) {
        const r = review(strength, seed, seed % 2 === 0);
        const text = JSON.stringify(r.exercises);
        for (const w of unmet) if (w.label.length > 1 && !met.has(w.code)) expect(text.includes(`"${w.label}"`)).toBe(false);
        for (const s of r.sentences) expect(s.words.every((c) => met.has(c))).toBe(true);
      }
    }
  });

  it("is Kappa's notebook once every kana is read: homework, then translations, then essays, each page testing something", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = review((["weak", "mid", "strong"] as const)[seed % 3], seed, false);
      const kinds = r.exercises.map((x) => (x.kind === "mark" ? x.page : x.kind));
      expect(kinds.every((k) => k === "fix" || k === "translate" || k === "essay")).toBe(true);
      expect(kinds.join(",")).toBe([...kinds].sort((a, b) => ["fix", "translate", "essay"].indexOf(a) - ["fix", "translate", "essay"].indexOf(b)).join(","));
      expect(kinds.filter((k) => k === "fix").length).toBeGreaterThanOrEqual(NOTEBOOK.min.fix);
      expect(kinds.filter((k) => k === "fix").length).toBeLessThanOrEqual(NOTEBOOK.max.fix);
      expect(r.exercises).toHaveLength(PAGES);
      r.tested.forEach((t) => expect(t.length).toBeGreaterThan(0));
      expect(r.notes.every((n) => n === null)).toBe(true);
      // the items said to be reviewed are the ones the pages test
      const tested = new Set(r.tested.flat());
      for (const it of r.items) expect(tested.has(it.code)).toBe(true);
    }
  });

  it("takes four pages each from what was missed, learned lately and long ago, however much is due", () => {
    const seqs = market.map((p) => p.seq);
    const finished = new Set([...Array.from({ length: 5 }, (_, i) => seqs[0] - 5 + i), ...seqs.slice(0, 4)]);
    const at = new Map(market.flatMap((p) => [...p.content.words, ...p.content.grammar].map((i) => [i.code, p.seq] as const)));
    // (with nine places finished the last five are lately: here the market's four, so what is before is of no place built)
    const all = new Set([...at.keys()]);
    const items = [...all];
    for (let seed = 1; seed <= 10; seed++) {
      const memory = new Map(items.map((c, i) => mem(c, -1 - (i % 9), 5, i % 10 === 0 ? { missed_right: 0, missed_on: "2026-12-01" } : {})));
      const r = buildReview({ places: market.map((p) => ({ ...p, townNumber: 1 + Math.floor((p.seq - seqs[0]) / 2) })), met: new Set([...met, ...all]), memory, now, seed, gated: false, finished: new Set([...finished, ...seqs]), turn: seed });
      expect(r.exercises).toHaveLength(PAGES);
      for (const [box, n] of Object.entries(BOX)) expect(r.boxes!.filter((b) => b === box), box).toHaveLength(n);
    }
  });

  it("has nothing to correct on two pages at most", () => {
    for (let seed = 1; seed <= 30; seed++)
      for (const strength of ["weak", "strong"] as const) {
        const r = review(strength, seed, false);
        const clean = r.exercises.filter((x) => (x.kind === "fix" && x.grade?.handedRight) || (x.kind === "mark" && x.lines.every((l) => !l.mistake)));
        expect(clean.length, `${strength} ${seed}`).toBeLessThanOrEqual(NO_MISTAKE);
      }
  });

  it("covers today's items: most of them are tested by some page", () => {
    let items = 0;
    let picked = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const r = review("weak", seed, false);
      items += r.items.length;
      picked += Math.min(REVIEW_MAX, [...met].length);
    }
    expect(items / picked).toBeGreaterThan(0.6);
  });

  it("a translation or essay page: mistakes in tappable pieces, two corrections to pick from, the right text when put right", () => {
    const all = new Set([...met, ...market.flatMap((p) => [...p.content.words.map((w) => w.code), ...p.content.grammar.map((g) => g.code)])]);
    let marks = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const memory = new Map([...all].map((c, i) => mem(c, -1 - ((i * 7 + seed * 13) % 11), 1 + (seed % 3) * 8)));
      const r = buildReview({ places: market, met: all, memory, now, seed, gated: false });
      for (const x of r.exercises) {
        if (x.kind !== "mark") continue;
        marks += 1;
        if (x.page === "translate") expect(x.source).toBeTruthy();
        expect(x.lines.length).toBeGreaterThan(0);
        for (const l of x.lines) {
          const shown = l.parts.map((p) => p.text).join("");
          if (!l.mistake) {
            expect(plain(shown)).toBe(plain(l.right));
            continue;
          }
          expect(l.parts[l.mistake.wrong].tile).toBe(true);
          expect(plain(shown)).not.toBe(plain(l.right));
          expect(plain(l.parts.map((p, k) => (k === l.mistake!.wrong ? l.mistake!.fix : p.text)).join(""))).toBe(plain(l.right));
          expect(l.mistake.options).toHaveLength(2);
          expect(l.mistake.options).toContain(l.mistake.fix);
          expect(l.mistake.why).toMatch(/[.!?]$/);
        }
      }
    }
    if (market.some((p) => p.content.translate?.length || p.content.essay?.length)) expect(marks).toBeGreaterThan(10);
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

describe("Kappa's homework in the review: right or wrong first", () => {
  it("marks right or wrong first only when every item the mistake is about is known well, and Kappa is sometimes right", () => {
    const fixes = (memory: Map<string, Memory>, seed: number) =>
      buildReview({ places: market, met, memory, now, seed, gated: false }).exercises.flatMap((x) => (x.kind === "fix" ? [x] : []));
    let graded = 0;
    let handedRight = 0;
    for (let seed = 1; seed <= 40; seed++) {
      // strong: long stability, last answered well
      const strong = new Map([...met].map((c) => mem(c, 5, 40)));
      for (const x of fixes(strong, seed)) {
        const codes = market.flatMap((p) => p.content.homework ?? []).find((h) => h.ja === x.right)!.codes;
        expect(!!x.grade).toBe(codes.every((c) => strong.has(c)));
        if (!x.grade) continue;
        graded += 1;
        if (x.grade.handedRight) handedRight += 1;
      }
      const weak = new Map([...met].map((c) => mem(c, -1, 1)));
      for (const x of fixes(weak, seed)) expect(x.grade).toBeUndefined();
    }
    expect(graded).toBeGreaterThan(20);
    expect(handedRight).toBeGreaterThan(0);
    expect(handedRight).toBeLessThan(graded);
  });
});

// review of #1084 (2026-12-26): の was answered wrong last, and came right by putting です right in a sentence with の.
describe("what was answered wrong last", () => {
  it("is tested only by a page about it, or asked by itself", () => {
    const wrong = new Map([...met].map((c) => [c, { ...mem(c, -1, 1)[1], last_grade: 1, missed_right: 0, missed_on: "2026-12-01" }] as const));
    let alone = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const r = buildReview({ places: market, met, memory: wrong, now, seed, gated: false, turn: seed });
      expect(r.exercises).toHaveLength(PAGES);
      r.tested.forEach((codes, i) => expect(codes.filter((c) => !r.about[i].includes(c))).toEqual([]));
      r.exercises.forEach((x, i) => {
        if (x.kind === "fix" || x.kind === "mark") return;
        alone += 1;
        expect(r.notes[i]).toBeTruthy();
      });
    }
    expect(alone).toBeGreaterThan(0);
  });
  // 水[を]飲んだほうがいいです graded 〜ほうがいい by its を
  it("asks a grammar point that is no single particle by its whole sentence put together", () => {
    const r = buildReview({ places: market, met, memory: new Map(), now, seed: 1, gated: false });
    const { grammar } = reviewables(market);
    for (const g of grammar.values())
      for (const s of r.sentences.filter((x) => x.grammar.some((alts) => alts.includes(g.code)))) expect(askForm(r.kit, s, g.label).kind, `${g.label}: ${s.ja}`).toBe("build");
  });
});

describe("what is left after a review", () => {
  const review = () => buildReview({ places: market, met, memory: new Map([...met].map((c) => mem(c, -1, 5))), now, seed: 3, gated: false });
  const after = (r: ReturnType<typeof review>, firsts: boolean[]) => {
    const grades = gradesFrom(r.tested, firsts, r.used);
    const mine = Object.values(reviewables(market)).flatMap((m) => [...m.keys()]).filter((c) => met.has(c));
    return { left: leftAfter(r.dueCount, r.dueTested, grades), due: mine.filter((c) => !grades.has(c)).length };
  };
  // review of #1022 (2026-12-26): what a wrong page only uses is not graded, so it is still due
  it("is what is still due once the answers are graded", () => {
    const r = review();
    expect(r.dueCount).toBeGreaterThan(30);
    const right = after(r, r.tested.map(() => true));
    const wrong = after(r, r.tested.map((_, i) => i % 4 !== 0));
    expect(right.left).toBe(right.due);
    expect(wrong.left).toBe(wrong.due);
    expect(wrong.left).toBeGreaterThan(right.left);
  });
  it("says nothing of a few", () => {
    const one = new Map([["A", 3]]);
    expect([leftAfter(REVIEW_MIN + 1, ["A"], one), leftAfter(REVIEW_MIN, ["A"], one)]).toEqual([REVIEW_MIN, 0]);
  });
});

describe("pickReview after a failed gate", () => {
  it("asks what was missed at the gate first, even with many items never reviewed", () => {
    const now = new Date("2026-12-19T00:00:00Z");
    const later = new Date(now.getTime() + 86_400_000).toISOString();
    const missed = ["M1", "M2", "M3", "M4", "M5", "M6", "M7"];
    const memory = new Map(missed.map((c) => [c, { due_at: later, stability: 1, lapses: 1, last_grade: 1 }]));
    const fresh = Array.from({ length: 12 }, (_, i) => `F${i}`);
    const { items } = pickReview([...fresh, ...missed], memory, now, new Set(missed));
    expect(items.slice(0, missed.length).map((x) => x.code).sort()).toEqual(missed);
  });
});

describe("pickRank", () => {
  const codes = (n: number) => Array.from({ length: n }, (_, i) => `V${String(i).padStart(4, "0")}`);
  const memory = (due: Record<string, [n: number, late: number]>) =>
    new Map(Object.entries(due).flatMap(([rank, [n, late]]) => codes(n).map((c, i) => [`${rank}|${c}`, { due_at: new Date(now.getTime() + (i < late ? -1 : 1) * 86_400_000).toISOString() }] as const)));
  const ranks = [{ rank: "n5", codes: codes(889) }, { rank: "n4", codes: codes(359) }];

  it("reviews N4 when its items are due and N5's are not, though more of N5 has been met", () => {
    expect(pickRank(ranks, memory({ n5: [889, 0], n4: [359, 359] }), now)).toBe("n4");
  });
  it("comes back to N5 when more of it is due", () => {
    expect(pickRank(ranks, memory({ n5: [889, 40], n4: [359, 39] }), now)).toBe("n5");
  });
  it("counts an item met but not in memory yet as due", () => {
    expect(pickRank(ranks, memory({ n5: [889, 3], n4: [350, 0] }), now)).toBe("n4");
  });
  it("takes the highest rank with enough to ask when nothing is due", () => {
    expect(pickRank(ranks, memory({ n5: [889, 0], n4: [359, 0] }), now)).toBe("n4");
    expect(pickRank([ranks[0], { rank: "n4", codes: codes(3) }], memory({ n5: [889, 0], n4: [3, 3] }), now)).toBe("n5");
  });
  it("works for a student who started at N4, and one who has met nothing", () => {
    expect(pickRank([ranks[1]], memory({}), now)).toBe("n4");
    expect(pickRank([], memory({}), now)).toBeNull();
  });
});
