import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace } from "@/lib/syllabus/content";
import { isCommon } from "@/lib/syllabus/support";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import type { Exercise } from "./build";
import { grammarOf } from "./grammar";
import { typedIsRight } from "./kana";
import { lessonOrder, practiceOf } from "./order";
import { type BuiltLesson, type PlaceData, standardSeen } from "./place";
import { inSetShape, SET_PRACTICE, shareOut, taughtBy } from "./rules";
import { buildSetLesson, sentenceOf } from "./set";

/** The market town in its fixed shape (the user, 2026-12-25). */
type At = PlaceData & { before: Set<string>; town: number };
const places: At[] = [];
beforeAll(async () => {
  const { tag, places: all } = await offlineTagger("n5");
  for (const [t, n, f] of placeFiles("n5").filter(([t]) => t <= 2)) {
    const p = all.find((x) => x.town === t && x.number === n)!;
    const content = (await buildPlace(p, f, tag, { pictures: pictureCodes(), categories: wordCategories("n5"), ...notesFor("n5"), kanaBefore: kanaBefore(all, p.seq) })).built;
    places.push({ seq: p.seq, town: t, content: inSetShape("n5", t, practiceOf(content.practice)) ? shareOut(content) : content, before: new Set(all.filter((x) => x.seq < p.seq).flatMap((x) => x.items.map((i) => i.code))) });
  }
}, 60000);

const market = () => places.filter((p) => p.town === 2);
const ORDER = lessonOrder(SET_PRACTICE);
function lessonsOf(p: At, extra: { firstTime?: boolean; seed?: number; sample?: number; waits?: (i: number) => number } = {}): BuiltLesson[] {
  const { waits = () => 1, ...rest } = extra;
  const at = places.indexOf(p);
  const earlier = places.slice(Math.max(0, at - 8), at);
  const seen = standardSeen(earlier, p.seq);
  const waiting = new Map(earlier.flatMap((q) => [...q.content.words, ...q.content.grammar]).map((x, i) => [x.code, waits(i)] as const));
  return ORDER.map((lesson) => buildSetLesson({ place: p, earlier, back: [], before: p.before, seen, waiting, lesson, firstTime: true, seed: 1, ...rest }));
}
const nameOf = (x: Exercise) => (x.kind === "choice" ? (x.asksReading ? "reading" : "meaning") : x.kind === "build" && x.say ? "heard build" : x.kind);
const made = (x: Exercise) => ["build", "type", "say", "recall"].includes(x.kind);

describe("the market town's fixed shape", { timeout: 60_000 }, () => {
  it("is the market town's alone", () => {
    for (const p of places) expect(inSetShape("n5", p.town, practiceOf(p.content.practice))).toBe(p.town === 2);
    expect(inSetShape("n5", 3, 7)).toBe(false);
    expect(inSetShape("n4", 2, 7)).toBe(false);
  });

  it("asks the same kinds in the same order at every place, whoever the student is", () => {
    const shape = (l: BuiltLesson) => l.exercises.map(nameOf);
    // (those with nothing new; the first place has them all)
    const plainOnes = (p: At, ls: BuiltLesson[]) => ls.map((l, i) => (p.content.words.some((w) => w.lesson === ORDER[i]) ? null : shape(l)));
    // (those with talks, and those without: ROWS and TALK_ROWS)
    for (const same of [market().filter((p) => p.content.talks?.length), market().filter((p) => !p.content.talks?.length)].filter((ps) => ps.length)) {
      const [first, ...rest] = same.map((p) => plainOnes(p, lessonsOf(p)));
      expect(first.filter((x) => !x)).toHaveLength(4);
      for (const r of rest) r.forEach((x, i) => x && expect(x).toEqual(first[i]));
      const last = same[same.length - 1];
      for (const waits of [() => 0, (i: number) => i % 3]) plainOnes(last, lessonsOf(last, { waits })).forEach((x, i) => x && expect(x).toEqual(first[i]));
    }
    // (those that bring the words: the same four steps for each word, and one harder question between two words)
    for (const p of market())
      lessonsOf(p).forEach((l, i) => {
        const words = p.content.words.filter((w) => w.lesson === ORDER[i]).length;
        const cards = shape(l).flatMap((x, k) => (x === "intro" ? [k] : []));
        expect(cards).toHaveLength(words);
        for (const k of cards) expect(shape(l).slice(k, k + 4)).toEqual(["intro", "meaning", "heard build", "build"]);
        // (これ alone, and a word that brings a new point, may take another)
        for (const [k, at] of cards.entries()) if (k) expect(at - cards[k - 1]).toBeLessThanOrEqual(5);
      });
  });

  it("follows an earlier word never met with sentences that have it, in the steps of a new word", () => {
    // (人 of Kappa's Pond, met by no one who skipped it, in the lessons with new words: the user's report on 2-1)
    const p = market()[0];
    const at = places.indexOf(p);
    const earlier = places.slice(Math.max(0, at - 8), at);
    const you = earlier.flatMap((q) => q.content.words).find((w) => w.label === "人")!;
    const seen = standardSeen(earlier, p.seq);
    seen.delete(you.code);
    let shown = 0;
    for (const lesson of ORDER)
      for (const seed of [1, 2, 3]) {
        const l = buildSetLesson({ place: p, earlier, back: [], before: p.before, seen, waiting: new Map(), lesson, firstTime: seed === 1, seed });
        const k = l.exercises.findIndex((x) => x.kind === "intro" && x.phrase.code === you.code);
        if (k < 0) continue;
        shown++;
        const steps = l.exercises.slice(k, k + 4);
        expect(steps.map(nameOf)).toEqual(["intro", "meaning", "heard build", "build"]);
        for (const x of steps.slice(2)) expect(JSON.stringify(x.kind === "build" ? x.answer : x)).toContain("人");
        expect(steps[2].kind === "build" && steps[2].answer).not.toBe(steps[3].kind === "build" && steps[3].answer);
        expect(l.tested).toHaveLength(l.exercises.length);
        expect(l.shared).toHaveLength(l.exercises.length);
      }
    expect(shown).toBeGreaterThan(0);
  });

  it("shows no card in a lesson of practice to one who skipped words of earlier places", () => {
    for (const p of market()) {
      const at = places.indexOf(p);
      const earlier = places.slice(Math.max(0, at - 8), at);
      const seen = standardSeen(earlier, p.seq);
      // (one word in three of every place before)
      for (const q of earlier) q.content.words.forEach((w, i) => i % 3 === 1 && seen.delete(w.code));
      const scene = new Set(p.content.dialogue.flatMap((l) => l.words));
      ORDER.forEach((lesson, i) => {
        if (p.content.words.some((w) => w.lesson === lesson)) return;
        for (const seed of [1, 2]) {
          const l = buildSetLesson({ place: p, earlier, back: [], before: p.before, seen, waiting: new Map(), lesson, firstTime: seed === 1, seed });
          const cards = l.exercises.flatMap((x) => (x.kind === "intro" ? [x.phrase.code!] : []));
          expect(cards.filter((c) => i < 7 || !scene.has(c)), `2-${places.indexOf(p) - 8}-${i + 1}`).toEqual([]);
          expect(l.exercises.filter((x) => x.kind !== "intro").length).toBeGreaterThanOrEqual(18);
        }
      });
    }
  });

  it("has no word of a place skipped whole in a lesson of practice, where there are sentences without", () => {
    const p = market()[0];
    const at = places.indexOf(p);
    const earlier = places.slice(Math.max(0, at - 8), at);
    const seen = standardSeen(earlier, p.seq);
    // (the greetings and the numbers of Kappa's Pond: おはよう came in lesson 3 without a card)
    const skipped = new Set(earlier.filter((q) => [3, 5, 6].includes(places.indexOf(q) + 1)).flatMap((q) => q.content.words.map((w) => w.code)));
    for (const c of skipped) seen.delete(c);
    const inScene = new Set(p.content.dialogue.flatMap((l) => l.words));
    for (const lesson of ORDER.filter((l) => !p.content.words.some((w) => w.lesson === l)))
      for (const seed of [1, 2]) {
        const l = buildSetLesson({ place: p, earlier, back: [], before: p.before, seen, waiting: new Map(), lesson, firstTime: seed === 1, seed });
        expect([...l.items, ...l.tested.flat()].filter((c) => skipped.has(c) && !inScene.has(c))).toEqual([]);
        expect(l.exercises.length).toBeGreaterThanOrEqual(18);
      }
  });

  it("has eight kinds of question, and the cards and the scene to read", () => {
    const kinds = new Set(market().flatMap((p) => lessonsOf(p).flatMap((l) => l.exercises.map(nameOf))));
    expect([...kinds].sort()).toEqual(["build", "comprehend", "fill", "heard build", "intro", "meaning", "reading", "recall", "say", "story", "type"]);
  });

  it("has the student make more of the answers on each square: about 70, 70 and 85 in 100", () => {
    const all = market().map((p) => lessonsOf(p));
    [[0, 3, 70], [3, 6, 70], [6, 8, 85]].forEach(([from, to, aim]) => {
      const xs = all.flatMap((ls) => ls.slice(from, to).flatMap((l) => l.exercises));
      const share = (100 * xs.filter(made).length) / xs.length;
      expect(Math.abs(share - aim)).toBeLessThanOrEqual(3);
    });
  });

  it("has every word of the place made at least once, and asks no word to know only to be written", () => {
    for (const p of market()) {
      const ls = lessonsOf(p);
      const done = new Set(ls.flatMap((l) => l.exercises.flatMap((x, i) => (made(x) ? l.tested[i] : []))));
      expect(p.content.words.filter((w) => !done.has(w.code)).map((w) => w.label)).toEqual([]);
      const know = new Set(places.flatMap((q) => q.content.words).filter((w) => w.tier === "know").map((w) => w.code));
      for (const l of ls) l.exercises.forEach((x, i) => x.kind === "type" && expect(l.tested[i].some((c) => know.has(c))).toBe(false));
    }
  });

  it("first meets new grammar in a sentence whose meaning is asked, and explains it only behind a button", () => {
    for (const [at, p] of places.entries()) {
      if (p.town !== 2) continue;
      lessonsOf(p).forEach((l, i) => {
        const lesson = ORDER[i];
        const fresh = new Set(p.content.grammar.filter((g) => g.lesson === lesson).map((g) => g.code));
        const known = new Set([...p.before, ...p.content.grammar.filter((g) => taughtBy(g.lesson, lesson)).map((g) => g.code)]);
        const g = grammarOf(l.exercises, places.slice(0, at + 1).map((q) => q.content), known, fresh);
        expect(g.of).toHaveLength(l.exercises.length);
        for (const code of fresh) {
          const first = g.of.findIndex((ns) => ns.some((n) => g.notes[n].code === code));
          expect(nameOf(l.exercises[first])).toBe("meaning");
          expect(g.notes.find((n) => n.code === code)).toMatchObject({ isNew: true });
          // (nor does a card's example show it before that)
          const own = p.content.words.flatMap((w) => (w.uses?.grammar.flat().includes(code) ? [w.ja] : []));
          for (const x of l.exercises.slice(0, first)) if (x.kind === "intro") expect(own).not.toContain(x.phrase.exampleJa);
        }
        l.exercises.forEach((x, k) => x.kind === "intro" && expect(g.of[k]).toEqual([]));
      });
    }
  });

  it("is the same for every student but for the questions on earlier places' words", () => {
    const p = market()[3];
    const own = new Set(p.content.words.map((w) => w.code));
    const a = lessonsOf(p);
    const b = lessonsOf(p, { waits: (i) => (i * 7) % 5, sample: 3 });
    a.forEach((l, i) => {
      expect(l.shared).toEqual(b[i].shared);
      expect(l.tested).toHaveLength(l.exercises.length);
      l.exercises.forEach((x, k) => {
        if (l.shared[k]) expect(b[i].exercises[k]).toEqual(x);
        else expect(l.tested[k].some((c) => own.has(c))).toBe(false);
      });
    });
    expect(a.every((l) => l.shared.includes(false))).toBe(true);
  });

  it("starts with the new words' cards when played again too, and nothing in it is everyone's", () => {
    for (const p of market())
      lessonsOf(p, { firstTime: false, seed: 2 }).forEach((l, i) => {
        const cards = l.exercises.flatMap((x) => (x.kind === "intro" ? [x.phrase.code] : []));
        expect(cards).toEqual(p.content.words.filter((w) => w.lesson === ORDER[i]).map((w) => w.code));
        if (i < 2) expect(l.exercises[0].kind).toBe("intro");
        expect(l.shared.some(Boolean)).toBe(false);
      });
  });

  it("never has a sentence built right after it was read or heard", () => {
    for (const p of market())
      for (const l of lessonsOf(p))
        l.exercises.forEach((x, k) => {
          const last = l.exercises[k - 1];
          if (x.kind === "build" && last?.kind === "comprehend") expect(last.lines.map((s) => s.ja)).not.toContain(x.answer);
        });
  });

  it("takes any of the sentence's right answers that differ only in the gap", () => {
    let more = 0;
    for (const p of market())
      for (const x of lessonsOf(p).flatMap((l) => l.exercises)) {
        if (x.kind !== "type") continue;
        const { before = "", after = "" } = x;
        const s = places.flatMap((q) => q.content.sentences).find((y) => y.ja === x.say);
        for (const a of s?.accepted ?? []) {
          if (a.length <= before.length + after.length || !a.startsWith(before) || !a.endsWith(after)) continue;
          more++;
          expect(typedIsRight(a.slice(before.length, a.length - after.length), x.answers)).toBe(true);
        }
      }
    expect(more).toBeGreaterThan(0);
  });

  it("spreads the supporting words, and asks played again the sentences had least", () => {
    const words = new Map(places.flatMap((p) => p.content.words).map((w) => [w.code, w]));
    const text = new Map(places.flatMap((p) => p.content.sentences).map((s) => [s.ja, s]));
    const uses = new Map<string, number>();
    for (const p of market()) {
      const own = new Set(p.content.words.map((w) => w.code));
      for (const x of lessonsOf(p).flatMap((l) => l.exercises))
        for (const c of new Set(text.get(sentenceOf(x) ?? "")?.words)) if (!own.has(c) && words.has(c) && !isCommon(words.get(c)!)) uses.set(c, (uses.get(c) ?? 0) + 1);
    }
    const n = [...uses.values()].sort((a, b) => b - a);
    const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
    // (42 in 100 before; 店, りんご, パン … the rest is for the sentences themselves)
    expect(sum(n.slice(0, 5)) / sum(n)).toBeLessThan(0.36);

    const p = market()[4];
    const at = places.indexOf(p);
    const earlier = places.slice(Math.max(0, at - 8), at);
    const waiting = new Map(earlier.flatMap((q) => q.content.words).map((w) => [w.code, 1] as const));
    const again = (asked?: ReadonlyMap<string, number>) =>
      buildSetLesson({ place: p, earlier, back: [], before: p.before, seen: standardSeen(earlier, p.seq), waiting, lesson: ORDER[2], firstTime: false, seed: 2, asked })
        .exercises.flatMap((x) => (x.kind === "say" || !text.has(sentenceOf(x) ?? "") ? [] : [sentenceOf(x)!]));
    const had = new Map(again().map((ja) => [ja, 5]));
    const next = again(had);
    expect(next.length).toBeGreaterThan(10);
    expect(next.filter((ja) => had.has(ja)).length).toBeLessThanOrEqual(next.length / 5);
  });

  it("brings the words a student met seldom, or got wrong, more than those they met often", () => {
    const words = new Map(places.flatMap((p) => p.content.words).map((w) => [w.code, w]));
    const text = new Map(places.flatMap((p) => p.content.sentences).map((s) => [s.ja, s]));
    // (half the words of each place met thirty times, the other half twice; all of them wait as much)
    const often = new Set<string>();
    for (const q of places) q.content.words.forEach((w, i) => i % 2 && often.add(w.code));
    const share = (missed?: ReadonlySet<string>) => {
      let [many, few] = [0, 0];
      for (const p of market().slice(4)) {
        const at = places.indexOf(p);
        const earlier = places.slice(Math.max(0, at - 8), at);
        const own = new Set(p.content.words.map((w) => w.code));
        const old = earlier.flatMap((q) => q.content.words).filter((w) => !own.has(w.code));
        const seen = new Map(old.map((w) => [w.code, often.has(w.code) ? 30 : 2] as const));
        for (const sample of [0, 1, 2, 3])
          for (const lesson of ORDER) {
            const l = buildSetLesson({ place: p, earlier, back: [], before: p.before, seen, missed, waiting: new Map(old.map((w) => [w.code, 1])), lesson, firstTime: true, seed: 1, sample });
            l.exercises.forEach((x, i) => {
              if (l.shared[i]) return;
              for (const c of new Set(text.get(sentenceOf(x) ?? "")?.words)) if (words.has(c) && !own.has(c) && !isCommon(words.get(c)!)) often.has(c) ? many++ : few++;
            });
          }
      }
      return many / (many + few);
    };
    const usual = share();
    expect(usual).toBeLessThan(0.45);
    // (those met often but got wrong come as if they were new)
    expect(share(often)).toBeGreaterThan(usual + 0.05);
  });

  it("played again, takes for each word a sentence had least, and builds a new word right after its card", () => {
    const text = new Map(places.flatMap((p) => p.content.sentences).map((s) => [s.ja, s]));
    const kinds = (x: Exercise) => (x.kind === "build" ? "build" : x.kind === "type" ? "type" : "");
    for (const p of market()) {
      const at = places.indexOf(p);
      const earlier = places.slice(Math.max(0, at - 8), at);
      const own = new Set(p.content.sentences.map((s) => s.ja));
      const waiting = new Map(earlier.flatMap((q) => q.content.words).map((w) => [w.code, 1] as const));
      const lesson = (n: number, asked: ReadonlyMap<string, number>) =>
        buildSetLesson({ place: p, earlier, back: [], before: p.before, seen: standardSeen(earlier, p.seq), waiting, lesson: n, firstTime: false, seed: 2, asked });
      const asked = new Map<string, number>();
      const inTalk = new Set((p.content.talks ?? []).flatMap((t) => t.turns.map((x) => x.reply))); // (kept for their talk)
      const note = (l: BuiltLesson) => l.exercises.forEach((x) => own.has(sentenceOf(x) ?? "") && asked.set(sentenceOf(x)!, (asked.get(sentenceOf(x)!) ?? 0) + 1));
      for (const n of ORDER) note(lesson(n, new Map(asked)));
      for (const n of [ORDER[2], ORDER[5], ORDER[6], ORDER[7]]) {
        const l = lesson(n, new Map(asked));
        const here = new Set(l.exercises.flatMap((x) => (x.kind === "say" ? x.items.map((i) => i.text) : [sentenceOf(x) ?? ""])));
        const later = new Set([...p.content.words, ...p.content.grammar].filter((x) => !taughtBy(x.lesson, n)).map((x) => x.code));
        const readable = (o: { words: string[]; grammar: string[][] }) => ![...o.words, ...o.grammar.flat()].some((c) => later.has(c));
        // (a sentence to build or type gives way only to one with none of its words had less and left out)
        for (const [i, x] of l.exercises.entries()) {
          const s = text.get(sentenceOf(x) ?? "");
          if (!s || !kinds(x) || !l.shared[i] && !own.has(s.ja) || inTalk.has(s.ja)) continue;
          const codes = s.words.filter((c) => p.content.words.some((w) => w.code === c && w.tier !== "know"));
          const better = codes.map((c) => p.content.sentences.some((o) => o.words.includes(c) && readable(o) && o.tiles.length >= 3 && !here.has(o.ja) && !inTalk.has(o.ja) && (asked.get(o.ja) ?? 0) < (asked.get(s.ja) ?? 0)));
          if (codes.length) expect(better.every(Boolean), `${p.seq} ${n} ${s.ja}`).toBe(false);
        }
        note(l);
      }
      // (however unevenly the sentences were had)
      const first = lesson(ORDER[0], new Map());
      const uneven = new Map(first.exercises.map((x) => [sentenceOf(x) ?? "", 12]));
      const shape = (l: BuiltLesson) => l.exercises.slice(0, 4 * p.content.words.filter((w) => w.lesson === ORDER[0]).length).map(nameOf);
      if (p !== market()[0]) expect(shape(lesson(ORDER[0], uneven))).toEqual(shape(first));
    }
  });
});
