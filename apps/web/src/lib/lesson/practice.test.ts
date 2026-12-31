import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, practiceUses, type BuiltPlace, type PlaceFile } from "@/lib/syllabus/content";
import { earlierPlaces, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { isGraded } from "./build";
import { pickWaiting, shortFirst, waitingOf } from "./mix";
import { aimOfPractice, lessonName, lessonOrder, MAX_PRACTICE, practiceIndex, practiceOf, squaresOf } from "./order";
import { buildPlaceLesson, type PlaceData } from "./place";
import { buildPracticeLesson, MIXED, OWN, pickOwn, type PracticeInput } from "./practice";
import { readsSentence } from "./readable";

// The market's places up to the tea house (2-6), as the database stores them.
const market: PlaceData[] = [];
let before: Set<string>;
let rebuild: (change: (f: PlaceFile) => PlaceFile) => ReturnType<typeof buildPlace>;
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  const opts = { pictures: pictureCodes(), categories: wordCategories("n5"), explanations: notesFor("n5").explanations };
  for (const [t, n, f] of placeFiles("n5").filter(([t, n]) => t === 2 && n <= 6)) {
    const p = places.find((x) => x.town === t && x.number === n)!;
    market.push({ seq: p.seq, content: (await buildPlace(p, f, tag, opts)).built });
    if (n === 6) {
      rebuild = (change) => buildPlace(p, change(structuredClone(f)), tag, opts);
      before = new Set(places.filter((x) => x.seq < p.seq).flatMap((x) => x.items.map((i) => i.code)));
    }
  }
}, 60000);

const tea = () => market[market.length - 1];
const input = (index: number, extra: Partial<PracticeInput> = {}): PracticeInput => ({
  place: tea(), earlier: market.slice(0, -1), before, seen: new Map(), waiting: new Map(market.slice(0, -1).flatMap((p) => p.content.words.map((w) => [w.code, 1] as const))), index, practice: 7, firstTime: true, seed: 1, ...extra,
});
const ALL = [1, 2, 3, 4, 5, 6, 7];

describe("squaresOf", () => {
  it("puts 3 to 5 lessons on a square (2 on the last of eight), every lesson once and in order", () => {
    expect(squaresOf(0)).toEqual([[1, 2, 3]]);
    expect(squaresOf(7)).toEqual([[1, 2, 4], [5, 6, 7], [8, 9, 10, 3]]);
    for (let practice = 0; practice <= MAX_PRACTICE; practice++) {
      const squares = squaresOf(practice);
      expect(squares.flat()).toEqual(lessonOrder(practice));
      for (const [i, x] of squares.entries()) expect(x.length >= (squares.flat().length === 8 && i === 2 ? 2 : 3) && x.length <= 5).toBe(true);
    }
  });
});

describe("the order of a place's lessons", () => {
  it("puts the practice between lessons 2 and 3", () => {
    expect(lessonOrder()).toEqual([1, 2, 3]);
    expect(lessonOrder(7)).toEqual([1, 2, 4, 5, 6, 7, 8, 9, 10, 3]);
    expect(lessonOrder(7).map(practiceIndex)).toEqual([0, 0, 1, 2, 3, 4, 5, 6, 7, 0]);
    expect(lessonName(10, 7)).toBe("Speak and write");
    expect([lessonName(3, 7), lessonName(6, 2)]).toEqual([null, null]);
  });
  it("takes only 1 to 7 from the content", () => {
    expect([undefined, null, 0, 8, 2.5, "7", 7].map(practiceOf)).toEqual([0, 0, 0, 0, 0, 0, 7]);
  });
});

describe("what each square of a place is for", () => {
  const tiles = (index: number) => {
    const own = pickOwn(tea().content, tea().content.sentences, index, 7, 1);
    return own.reduce((n, a) => n + a.s.tiles.length, 0) / own.length;
  };
  it("is learning, practice, then use, and nothing where a place is one square", () => {
    expect(ALL.map((i) => aimOfPractice(i, 7))).toEqual(["learn", "practice", "practice", "practice", "use", "use", "use"]);
    expect([1, 2, 3].map((i) => aimOfPractice(i, 3))).toEqual(["learn", "use", "use"]);
    expect([aimOfPractice(0, 0), aimOfPractice(1, 2)]).toEqual([null, null]);
    expect([4, 8, 5, 9].map((n) => lessonName(n, 7))).toEqual(["Read", "Longer reading", "Listen", "Longer listening"]);
  });
  it("takes longer sentences from square to square", () => {
    const [learn, ...rest] = ALL.map(tiles);
    const practice = rest.slice(0, 3);
    const use = rest.slice(3);
    expect(Math.min(...practice)).toBeGreaterThan(learn);
    expect(Math.min(...use)).toBeGreaterThan(Math.max(...practice));
    const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
    expect(mean(use)).toBeGreaterThan(mean(practice) + 1);
  });
  it("asks whole sentences where the words are used", () => {
    for (const seed of [1, 2, 3]) {
      const kinds = (index: number) => buildPracticeLesson(input(index, { seed })).exercises.map((e) => e.kind);
      expect(new Set(kinds(5))).toEqual(new Set(["choice", "spot", "build"]));
      expect(kinds(6)).toContain("comprehend");
      expect(kinds(6)).not.toContain("listen");
    }
  });
});

describe("buildPracticeLesson", () => {
  it("brings nothing new, about twenty questions, one item list for each", () => {
    for (const index of ALL)
      for (const seed of [1, 2, 3]) {
        const { exercises, tested } = buildPracticeLesson(input(index, { seed }));
        expect(exercises.every(isGraded)).toBe(true);
        expect(exercises.length).toBeGreaterThanOrEqual(14);
        expect(exercises.length).toBeLessThanOrEqual(OWN + MIXED);
        expect(tested).toHaveLength(exercises.length);
      }
  });

  it("trains its skill", () => {
    const kinds = (index: number) => buildPracticeLesson(input(index)).exercises.map((e) => e.kind);
    expect(kinds(2).every((k) => ["listen", "build", "type", "choice", "fill"].includes(k))).toBe(true);
    expect(kinds(2).filter((k) => k === "listen" || k === "build").length).toBeGreaterThan(10);
    expect(kinds(3)).toContain("spot");
    expect(kinds(4).filter((k) => k === "build").length).toBeGreaterThan(10);
    expect(kinds(7).filter((k) => k === "say")).toHaveLength(3);
    expect(kinds(7)).toContain("type");
  });

  it("asks every word of the place through the seven lessons, those to use far more than before", () => {
    const met = new Map<string, number>();
    for (const index of ALL) for (const c of buildPracticeLesson(input(index)).items) met.set(c, (met.get(c) ?? 0) + 1);
    for (const w of tea().content.words) expect(met.get(w.code) ?? 0, w.label).toBeGreaterThanOrEqual(w.tier === "use" ? 10 : 5);
  });

  it("uses no sentence twice in a lesson, and goes through the others before one comes back", () => {
    const pool = tea().content.sentences;
    const uses = new Map<string, number>();
    for (const index of ALL) {
      const ja = pickOwn(tea().content, pool, index, 7, 1).map((a) => a.s.ja);
      expect(new Set(ja).size).toBe(OWN);
      for (const s of ja) uses.set(s, (uses.get(s) ?? 0) + 1);
    }
    // (or as many as seven lessons have room for)
    expect(uses.size).toBeGreaterThanOrEqual(Math.min(pool.length, ALL.length * OWN) * 0.9);
  });

  it("shows only what is taught by then, in the sentences the content has", () => {
    const known = new Set([...before, ...tea().content.words.map((w) => w.code), ...tea().content.grammar.map((g) => g.code)]);
    const readable = new Set(market.flatMap((p) => p.content.sentences.filter((s) => readsSentence(s, known)).map((s) => s.ja)));
    for (const index of ALL)
      for (const x of buildPracticeLesson(input(index)).exercises) {
        if (x.kind === "build") expect(readable.has(x.answer)).toBe(true);
        if (x.kind === "say") for (const i of x.items) expect(readable.has(i.text)).toBe(true);
      }
  });

  it("has every word to use written at least once", () => {
    const written = new Set(ALL.flatMap((index) => { const l = buildPracticeLesson(input(index)); return l.exercises.flatMap((x, i) => (x.kind === "type" ? l.tested[i] : [])); }));
    for (const w of tea().content.words.filter((w) => w.tier === "use" && !w.label.includes("〜"))) expect(written.has(w.code), w.label).toBe(true);
  });

  it("mixes in the words of earlier places that wait most", () => {
    const pan = market[0].content.words.find((w) => w.label === "パン")!;
    const { items } = buildPracticeLesson(input(1, { waiting: new Map([[pan.code, 2]]) }));
    expect(items).toContain(pan.code);
  });
});

describe("words of earlier places in the place's own lessons", () => {
  const lesson = (n: 1 | 2 | 3, waiting: Map<string, number>, back: PlaceData[]) =>
    buildPlaceLesson({ place: tea(), earlier: [], before, seen: new Map(), lesson: n, firstTime: true, seed: 1, back: { places: back, waiting } });

  it("brings back one learned any number of places ago", () => {
    const pan = market[0].content.words.find((w) => w.label === "パン")!;
    for (const n of [1, 2, 3] as const) {
      expect(lesson(n, new Map([[pan.code, 1]]), [market[0]]).items).toContain(pan.code);
      expect(lesson(n, new Map(), [market[0]]).items).not.toContain(pan.code);
    }
  });

  it("brings back its grammar too, asked in a sentence", () => {
    // Each point of the market's first place, at a tea house whose own sentences and dialogue do not use it.
    for (const { code } of market[0].content.grammar) {
      const uses = (x: { grammar?: string[][] }) => (x.grammar ?? []).flat().includes(code);
      const c = tea().content;
      const place = { ...tea(), content: { ...c, sentences: c.sentences.filter((x) => !uses(x)), dialogue: c.dialogue.filter((x) => !uses(x)) } };
      const tested = (waiting: Map<string, number>) =>
        buildPlaceLesson({ place, earlier: [], before, seen: new Map(), lesson: 2, firstTime: true, seed: 1, back: { places: [market[0]], waiting } }).tested.flat();
      expect(tested(new Map([[code, 1]]))).toContain(code);
      expect(tested(new Map())).not.toContain(code);
    }
  });
});

describe("grammar a sentence is only tagged with (G128, taught at N4 3-3)", () => {
  // N4 up to 2-1, every word of the earlier places met six times and waiting.
  const n4: (PlaceData & { town: number; number: number })[] = [];
  let taughtBefore: (seq: number) => Set<string>;
  beforeAll(async () => {
    const { tag, places } = await offlineTagger("n4");
    const opts = { pictures: pictureCodes(), categories: wordCategories("n4"), ...notesFor("n4") };
    for (const [t, n, f] of placeFiles("n4").filter(([t, n]) => t === 1 || (t === 2 && n === 1))) {
      const p = places.find((x) => x.town === t && x.number === n)!;
      n4.push({ seq: p.seq, town: t, number: n, content: (await buildPlace(p, f, tag, opts)).built });
    }
    const n5 = earlierPlaces("n4").places;
    taughtBefore = (seq) => new Set([...n5, ...places.filter((x) => x.seq < seq)].flatMap((x) => x.items.map((i) => i.code)));
  }, 60000);
  const at = (t: number, n: number) => n4.findIndex((p) => p.town === t && p.number === n);

  it("is met and graded only once it is taught, and its sentences are asked all the same", () => {
    const lessons = (known: string[]) => {
      const out: { items: string[]; tested: string[][] }[] = [];
      for (const i of [at(1, 8), at(2, 1)]) {
        const earlier = n4.slice(0, i);
        const met = earlier.flatMap((p) => p.content.words.map((w) => w.code));
        const waiting = new Map(met.map((c) => [c, 1] as const));
        const taught = new Set([...taughtBefore(n4[i].seq), ...known]);
        for (const seed of [1, 2, 3]) {
          for (const lesson of [1, 2, 3] as const)
            out.push(buildPlaceLesson({ place: n4[i], earlier, before: taught, seen: new Map(met.map((c) => [c, 6])), lesson, firstTime: true, seed, back: { places: [], waiting } }));
          for (const index of ALL) out.push(buildPracticeLesson({ place: n4[i], earlier, before: taught, seen: new Map(), waiting, index, practice: 7, firstTime: seed === 1, seed }));
        }
      }
      return { items: out.flatMap((l) => l.items), tested: out.flatMap((l) => l.tested.flat()) };
    };
    const sooner = lessons([]);
    expect(sooner.items).not.toContain("G128");
    expect(sooner.tested).not.toContain("G128");
    const later = lessons(["G128"]);
    expect(later.items).toContain("G128");
    expect(later.tested).toContain("G128");
  });
});

describe("waitingOf", () => {
  const now = new Date("2027-01-11T00:00:00Z");
  const m = (last: string, due: string, grade = 3) => ({ last_review_at: last, due_at: due, last_grade: grade });
  it("grows with the share of the interval gone by, and more for what was missed", () => {
    const w = waitingOf(["new", "fresh", "due", "held", "late", "missed"], new Map([
      ["fresh", m("2027-01-10T00:00:00Z", "2027-01-20T00:00:00Z")],
      ["due", m("2027-01-01T00:00:00Z", "2027-01-11T00:00:00Z")],
      ["held", m("2027-01-04T00:00:00Z", "2027-07-01T00:00:00Z")],
      ["late", m("2026-01-01T00:00:00Z", "2026-01-02T00:00:00Z")],
      ["missed", m("2027-01-10T00:00:00Z", "2027-01-20T00:00:00Z", 1)],
    ]), now);
    expect([...w].map(([c, v]) => [c, Math.round(v * 10) / 10])).toEqual([["new", 1], ["fresh", 0.1], ["due", 1], ["held", 0.5], ["late", 3], ["missed", 1.1]]);
  });
  it("puts what is short of its meetings before what has had them (app-123)", () => {
    const waiting = new Map([["none", 1], ["half", 1], ["full", 1], ["over", 2], ["other", 1]]);
    const seen = new Map([["half", 6], ["full", 12], ["over", 30]]);
    const aims = new Map(["none", "half", "full", "over"].map((c) => [c, 12]));
    expect([...shortFirst(waiting, seen, aims)]).toEqual([["none", 5], ["half", 3], ["full", 1], ["over", 2], ["other", 1]]);
  });
  it("nothing waits, nothing is picked", () => {
    expect(pickWaiting(tea().content.sentences, new Map(), new Set(), 4, () => 0.5)).toEqual([]);
  });
});

describe("the content's practice", () => {
  it("needs enough sentences for every word", async () => {
    expect(practiceUses(7, "use")).toEqual({ least: 4, aim: 20 });
    expect(practiceUses(7, "know")).toEqual({ least: 2, aim: 10 });
    const { errors } = await rebuild((f) => ({ ...f, practice: 7, sentences: f.sentences!.slice(0, 12) }));
    expect(errors.some((e) => e.includes("practice 7 に"))).toBe(true);
    expect((await rebuild((f) => ({ ...f, practice: 9 }))).errors.some((e) => e.includes("1〜7"))).toBe(true);
    // (without it, what its town's shape takes: lib/lesson/rules.ts)
    const plain = (await rebuild((f) => ({ ...f, practice: undefined }))) as { built: BuiltPlace };
    expect(plain.built.practice).toBe(7);
  }, 30000);
});
