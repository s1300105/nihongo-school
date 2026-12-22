/**
 * Kappa's notebook (docs/ゲームと学び方.md): the memory review of a student who reads every kana is made only of
 * pages Kappa wrote, which the student corrects as the teacher:
 *
 *   homework   one sentence with one mistake in it (lib/lesson/homework.ts)
 *   translate  his Japanese for the teacher's English: good Japanese that says something else, now and then right
 *   essay      a few sentences whose mistakes show only against the rest; how many is not said (now and then none)
 *
 * The pages are chosen to cover the items due today, the weakest first: a page whose mistake is about an item
 * counts most, one that only uses it counts a little. Every page tests the items its mistakes are about (also a
 * mistake Kappa did not make this time: the student read it and let it stand) and the items due today it uses.
 * Items no written page covers come in a translation Kappa got right, made from one of the place's sentences.
 * Pure and seeded.
 */
import type { BuiltEssay, BuiltHomework, BuiltSentence } from "@/lib/syllabus/content";
import { sentenceParts } from "@/lib/syllabus/content";
import { shuffle, type Exercise } from "./build";
import { fixOf } from "./homework";
import { KANJI, waysOf } from "./kit";
import type { PlaceData } from "./place";
import { readsSentence } from "./readable";

type MarkExercise = Extract<Exercise, { kind: "mark" }>;
type Line = MarkExercise["lines"][number];
type Parts = Line["parts"];

/** How many pages of each kind at least (when the student can read that many), and at most. */
export const NOTEBOOK = { min: { fix: 2, translate: 2, essay: 1 }, max: { fix: 3, translate: 3, essay: 2 }, pages: 8, extra: 2 } as const;
/** How often Kappa gets a translation right, and how often each mistake of an essay is still there. */
export const TRANSLATE_RIGHT = 0.3;
export const ESSAY_KEEP = 0.75;

export type NotebookInput = {
  places: readonly PlaceData[];
  met: ReadonlySet<string>;
  weight: ReadonlyMap<string, number>; // the items to review today and how weak each is (higher: weaker)
  strong: ReadonlySet<string>; // items held well: their homework is marked right or wrong first
  kanaLabels: ReadonlyMap<string, string>; // kana items to review today: code → the letter
  rand: () => number;
};
export type Page = { x: Exercise; tested: string[]; covers: string[] };

type Kind = "fix" | "translate" | "essay";
type Candidate = { kind: Kind; key: string; mistakes: string[]; uses: string[]; text: string; make: () => Exercise };

const readable = (met: ReadonlySet<string>, words: string[], grammar: string[][]) => readsSentence({ words, grammar }, met);

/**
 * Whether a piece the student is shown as wrong (Kappa's own, or the other way to correct it) has a word not met yet:
 * the sentence is tagged by its right words only, so 金曜日 could stand beside 火曜日 before it is taught. A word in kana
 * only counts when it is the whole piece (いる is in many others).
 */
function unmetIn(places: readonly PlaceData[], met: ReadonlySet<string>) {
  const known = new Set<string>();
  const unmet = new Set<string>();
  for (const p of places) for (const w of p.content.words) for (const way of waysOf(w)) (met.has(w.code) ? known : unmet).add(way);
  for (const way of known) unmet.delete(way);
  const kanji = [...unmet].filter((way) => KANJI.test(way));
  return (piece: string) =>
    unmet.has(piece) || (!known.has(piece) && kanji.some((way) => piece.includes(way) && ![...known].some((k) => k.length > way.length && k.includes(way) && piece.includes(k))));
}

/** Kappa's text with a mistake put right (a piece that should go is left out). */
function fixed(parts: Parts, wrong: number, fix: string): Parts {
  return parts.flatMap((p, i) => (i !== wrong ? [p] : fix ? [{ ...p, text: fix }] : []));
}

/** A translation page: Kappa's own, or (now and then) the right one. */
export function translatePage(h: BuiltHomework, rand: () => number): MarkExercise {
  const keep = rand() >= TRANSLATE_RIGHT;
  const line: Line = keep
    ? { parts: h.parts, right: h.ja, en: h.en, mistake: { wrong: h.wrong, fix: h.fix, options: shuffle([h.fix, h.alt], rand), why: h.why } }
    : { parts: fixed(h.parts, h.wrong, h.fix), right: h.ja, en: h.en };
  return { kind: "mark", page: "translate", title: "Kappa's translation", source: h.en, lines: [line], say: h.ja };
}

/** An essay page: each of Kappa's mistakes is there or (now and then) already put right. */
export function essayPage(e: BuiltEssay, rand: () => number): MarkExercise {
  const lines: Line[] = e.lines.map((l) => {
    const m = l.mistake;
    if (!m) return { parts: l.parts, right: l.ja, en: l.en };
    if (rand() >= ESSAY_KEEP) return { parts: fixed(l.parts, m.wrong, m.fix), right: l.ja, en: l.en };
    return { parts: l.parts, right: l.ja, en: l.en, mistake: { wrong: m.wrong, fix: m.fix, options: shuffle([m.fix, m.alt], rand), why: m.why } };
  });
  return { kind: "mark", page: "essay", title: e.title, lines, say: e.lines.map((l) => l.ja).join("") };
}

/** A translation Kappa got right, made from a sentence of a place (for items no written page covers). */
function rightPage(s: BuiltSentence): MarkExercise | null {
  const parts = sentenceParts(s.ja, s.tiles);
  if (!parts) return null;
  return { kind: "mark", page: "translate", title: "Kappa's translation", source: s.en, lines: [{ parts, right: s.ja, en: s.en }], say: s.ja };
}

/** The pages Kappa hands in today, homework first, then translations, then essays. */
export function makeNotebook(input: NotebookInput): Page[] {
  const { met, weight, rand } = input;
  const places = [...input.places].sort((a, b) => a.seq - b.seq);
  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  const hasUnmet = unmetIn(places, met);
  /** Every piece of a mistake can be read: what Kappa wrote and the other correction. */
  const shows = (m: { alt: string; wrong: number }, parts: Parts) => !hasUnmet(parts[m.wrong].text) && !hasUnmet(m.alt);
  const add = (c: Candidate) => {
    if (seen.has(c.text)) return;
    seen.add(c.text);
    candidates.push(c);
  };
  for (const p of places) {
    for (const h of p.content.homework ?? [])
      if (readable(met, h.words, h.grammar) && shows(h, h.parts))
        add({
          kind: "fix",
          key: `${h.parts[h.wrong].text}→${h.fix}`,
          mistakes: h.codes,
          uses: [...h.words, ...h.grammar.flat()],
          text: h.ja,
          make: () => fixOf(h, rand, h.codes.length > 0 && h.codes.every((c) => input.strong.has(c))),
        });
    for (const h of p.content.translate ?? [])
      if (readable(met, h.words, h.grammar) && shows(h, h.parts))
        add({ kind: "translate", key: `${h.parts[h.wrong].text}→${h.fix}`, mistakes: h.codes, uses: [...h.words, ...h.grammar.flat()], text: h.ja, make: () => translatePage(h, rand) });
    for (const e of p.content.essay ?? [])
      if (e.lines.every((l) => readable(met, l.words, l.grammar) && (!l.mistake || shows(l.mistake, l.parts))))
        add({
          kind: "essay",
          key: e.title + e.lines[0]?.ja,
          mistakes: e.lines.flatMap((l) => l.mistake?.codes ?? []),
          uses: e.lines.flatMap((l) => [...l.words, ...l.grammar.flat()]),
          text: e.lines.map((l) => l.ja).join(""),
          make: () => essayPage(e, rand),
        });
  }

  // What a page covers of today's items: its words and grammar, and the kana letters in it.
  const coverOf = (c: { mistakes: string[]; uses: string[]; text: string }) => {
    const codes = new Set([...c.mistakes, ...c.uses].filter((x) => weight.has(x)));
    for (const [code, label] of input.kanaLabels) if (c.text.includes(label)) codes.add(code);
    return codes;
  };
  const covered = new Set<string>();
  const luck = new Map(candidates.map((c) => [c, 0.5 + rand()]));
  const score = (c: Candidate) => {
    let s = 0;
    for (const x of coverOf(c)) if (!covered.has(x)) s += (weight.get(x) ?? 0) * (c.mistakes.includes(x) ? 3 : 1);
    return s;
  };
  const chosen: Candidate[] = [];
  const keys = new Set<string>();
  const count = (k: Kind) => chosen.filter((c) => c.kind === k).length;
  const take = (c: Candidate) => {
    chosen.push(c);
    keys.add(c.key);
    for (const x of coverOf(c)) covered.add(x);
  };
  const best = (ok: (c: Candidate) => boolean) =>
    candidates
      .filter((c) => !chosen.includes(c) && !keys.has(c.key) && ok(c))
      .map((c) => ({ c, s: (score(c) + 1) * luck.get(c)! }))
      .sort((a, b) => b.s - a.s)[0]?.c;
  const kinds: Kind[] = ["fix", "translate", "essay"];
  // Every kind of page at least a little (taking turns, so each takes the weakest items still open)…
  for (let round = 0; round < 3; round++)
    for (const k of kinds) {
      if (count(k) >= NOTEBOOK.min[k] || chosen.length >= NOTEBOOK.pages) continue;
      const c = best((c) => c.kind === k);
      if (c) take(c);
    }
  // …then more pages while today's items are still open.
  while (chosen.length < NOTEBOOK.pages) {
    const c = best((c) => count(c.kind) < NOTEBOOK.max[c.kind] && score(c) > 0);
    if (!c) break;
    take(c);
  }
  const pages: Page[] = kinds.flatMap((k) =>
    chosen
      .filter((c) => c.kind === k)
      .map((c) => {
        const cover = [...coverOf(c)];
        return { x: c.make(), tested: [...new Set([...c.mistakes, ...cover])], covers: cover };
      }),
  );

  // Items still open: a translation Kappa got right, from the shortest sentence the student can read that has them.
  const sentences = places.flatMap((p) => p.content.sentences).filter((s) => readable(met, s.words, s.grammar) && !seen.has(s.ja));
  for (let extra = 0; extra < NOTEBOOK.extra; extra++) {
    const open = [...weight.keys()].filter((x) => !covered.has(x)).sort((a, b) => weight.get(b)! - weight.get(a)!);
    const s = open
      .map((x) => sentences.filter((s) => coverOf({ mistakes: [], uses: [...s.words, ...s.grammar.flat()], text: s.ja }).has(x)).sort((a, b) => a.ja.length - b.ja.length)[0])
      .find(Boolean);
    if (!s) break;
    const x = rightPage(s);
    seen.add(s.ja);
    if (!x) continue;
    const cover = [...coverOf({ mistakes: [], uses: [...s.words, ...s.grammar.flat()], text: s.ja })];
    for (const c of cover) covered.add(c);
    // (with the other translations, before the essays)
    const essays = pages.findIndex((p) => p.x.kind === "mark" && p.x.page === "essay");
    pages.splice(essays < 0 ? pages.length : essays, 0, { x, tested: cover, covers: cover });
  }
  return pages;
}
