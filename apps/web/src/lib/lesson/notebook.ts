/**
 * Kappa's notebook (docs/ゲームと学び方.md): the memory review of a student who reads every kana is made only of
 * pages Kappa wrote, which the student corrects as the teacher:
 *
 *   homework   one sentence with one mistake in it (lib/lesson/homework.ts)
 *   translate  his Japanese for the teacher's English: good Japanese that says something else, now and then right
 *   essay      a few sentences whose mistakes show only against the rest; how many is not said (now and then none)
 *
 * The pages are chosen to cover the items due today, the weakest first: a page whose mistake is about an item
 * counts most, one that only uses it counts a little. An item that keeps coming back meets another page each time
 * (`times`), and where few pages are about it, two times in three one of the sentences that use it. Every page tests the
 * items its mistakes are about and the items due today it uses (not a word only in a mistake Kappa did not make this
 * time: it is nowhere on the page), and what else is due and there was no room for (`also`). Items no written page covers come in a translation Kappa got right, made from one
 * of the place's sentences.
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
  also?: ReadonlySet<string>; // items due that this review has no room for: a page that uses them tests them too
  times?: ReadonlyMap<string, number>; // how often each item was reviewed so far
  graded?: (code: string) => boolean; // whether an item is graded here (at N4, its N5 words are not)
  rand: () => number;
};
export type Page = { x: Exercise; tested: string[]; covers: string[]; used: string[] }; // (used: of `tested`, what is only `also` there)

type Kind = "fix" | "translate" | "essay";
type Candidate = { kind: Kind; key: string; mistakes: string[]; uses: string[]; text: string; make: (whole?: boolean) => Exercise; hidden: (x: Exercise) => Set<string> };

/** With this many pages about an item, they alone take turns; with fewer, sentences that use it come in between. */
const ENOUGH_PAGES = 3;
/** How many of today's items may wait for a sentence, at most. */
const WAITING = 4;
/** What each item due besides today's adds to a page's score, and for how many of them at most. */
const ALSO = 0.1;
const ALSO_MOST = 4;
/** Of the sentences that use an item, how many take turns (the shortest). */
const SENTENCES = 6;

const usesOf = (s: { words: string[]; grammar: string[][] }) => [...s.words, ...s.grammar.flat()];

/** The items of the mistakes a page was made without, that are nowhere else on it. */
function notShown(mistakes: { codes: string[]; shown: boolean }[], uses: readonly string[]): Set<string> {
  const there = new Set([...uses, ...mistakes.filter((m) => m.shown).flatMap((m) => m.codes)]);
  return new Set(mistakes.filter((m) => !m.shown).flatMap((m) => m.codes.filter((c) => !there.has(c))));
}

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

/** A translation page: Kappa's own, or (now and then, unless `whole`) the right one. */
export function translatePage(h: BuiltHomework, rand: () => number, whole = false): MarkExercise {
  const keep = rand() >= TRANSLATE_RIGHT || whole;
  const line: Line = keep
    ? { parts: h.parts, right: h.ja, en: h.en, mistake: { wrong: h.wrong, fix: h.fix, options: shuffle([h.fix, h.alt], rand), why: h.why } }
    : { parts: fixed(h.parts, h.wrong, h.fix), right: h.ja, en: h.en };
  return { kind: "mark", page: "translate", title: "Kappa's translation", source: h.en, lines: [line], say: h.ja };
}

/** An essay page: each of Kappa's mistakes is there or (now and then, unless `whole`) already put right. */
export function essayPage(e: BuiltEssay, rand: () => number, whole = false): MarkExercise {
  const lines: Line[] = e.lines.map((l) => {
    const m = l.mistake;
    if (!m) return { parts: l.parts, right: l.ja, en: l.en };
    if (rand() >= ESSAY_KEEP && !whole) return { parts: fixed(l.parts, m.wrong, m.fix), right: l.ja, en: l.en };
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
          uses: usesOf(h),
          text: h.ja,
          make: (whole) => fixOf(h, rand, !whole && h.codes.length > 0 && h.codes.every((c) => input.strong.has(c))),
          hidden: (x) => notShown([{ codes: h.codes, shown: !(x.kind === "fix" && x.grade?.handedRight) }], usesOf(h)),
        });
    for (const h of p.content.translate ?? [])
      if (readable(met, h.words, h.grammar) && shows(h, h.parts))
        add({
          kind: "translate",
          key: `${h.parts[h.wrong].text}→${h.fix}`,
          mistakes: h.codes,
          uses: usesOf(h),
          text: h.ja,
          make: (whole) => translatePage(h, rand, whole),
          hidden: (x) => notShown([{ codes: h.codes, shown: x.kind === "mark" && !!x.lines[0].mistake }], usesOf(h)),
        });
    for (const e of p.content.essay ?? [])
      if (e.lines.every((l) => readable(met, l.words, l.grammar) && (!l.mistake || shows(l.mistake, l.parts))))
        add({
          kind: "essay",
          key: e.title + e.lines[0]?.ja,
          mistakes: e.lines.flatMap((l) => l.mistake?.codes ?? []),
          uses: e.lines.flatMap(usesOf),
          text: e.lines.map((l) => l.ja).join(""),
          make: (whole) => essayPage(e, rand, whole),
          hidden: (x) => notShown(e.lines.flatMap((l, i) => (l.mistake ? [{ codes: l.mistake.codes, shown: x.kind === "mark" && !!x.lines[i].mistake }] : [])), e.lines.flatMap(usesOf)),
        });
  }

  // What a page covers of today's items: its words and grammar, and the kana letters in it.
  const coverOf = (c: { mistakes: string[]; uses: string[]; text: string }) => {
    const codes = new Set([...c.mistakes, ...c.uses].filter((x) => weight.has(x)));
    for (const [code, label] of input.kanaLabels) if (c.text.includes(label)) codes.add(code);
    return codes;
  };
  const sentences = places.flatMap((p) => p.content.sentences).filter((s) => readable(met, s.words, s.grammar) && !seen.has(s.ja) && sentenceParts(s.ja, s.tiles));
  const sentenceCover = (s: BuiltSentence) => coverOf({ mistakes: [], uses: usesOf(s), text: s.ja });
  const alsoIn = (uses: readonly string[]) => [...new Set(uses)].filter((x) => input.also?.has(x) && !weight.has(x));
  // The turn of each of today's items: the page, or the sentence, it meets this time.
  const turns = new Map<string, { page?: Candidate; sentence?: BuiltSentence }>();
  for (const x of weight.keys()) {
    const about = candidates.filter((c) => c.mistakes.includes(x));
    const using = candidates.filter((c) => !c.mistakes.includes(x) && coverOf(c).has(x));
    const inSentences = sentences.filter((s) => sentenceCover(s).has(x)).sort((a, b) => a.ja.length - b.ja.length).slice(0, SENTENCES);
    const others = [...inSentences.map((sentence) => ({ sentence })), ...using.map((page) => ({ page }))];
    const n = input.times?.get(x) ?? 0;
    const pages = about.map((page) => ({ page }));
    const mine = !others.length || pages.length >= ENOUGH_PAGES ? pages : !pages.length ? others : null;
    const turn = mine ? mine[n % mine.length] : n % 3 === 0 ? pages[(n / 3) % pages.length] : others[(n - 1 - Math.floor(n / 3)) % others.length];
    if (turn) turns.set(x, turn);
  }
  // The weakest whose turn is a sentence wait for it, as many as there is room for: the written pages leave them out.
  const waiting = new Set(
    [...weight.keys()].filter((x) => turns.get(x)?.sentence).sort((a, b) => weight.get(b)! - weight.get(a)!).slice(0, WAITING),
  );
  const covered = new Set<string>();
  const passed = new Set<string>(); // (of `also`)
  const luck = new Map(candidates.map((c) => [c, 0.5 + rand()]));
  const score = (c: Candidate) => {
    let s = 0;
    for (const x of coverOf(c))
      if (!covered.has(x) && !waiting.has(x)) s += (weight.get(x) ?? 0) * (turns.get(x)?.page === c ? 6 : 1);
    return s;
  };
  /** Between pages as good for today's items, the one that uses more of what else is due. */
  const extra = (c: Candidate) => {
    const n = alsoIn(c.uses).filter((x) => !passed.has(x)).length;
    return Math.min(ALSO_MOST, n) * ALSO;
  };
  const chosen: Candidate[] = [];
  const keys = new Set<string>();
  const count = (k: Kind) => chosen.filter((c) => c.kind === k).length;
  const take = (c: Candidate) => {
    chosen.push(c);
    keys.add(c.key);
    for (const x of coverOf(c)) covered.add(x);
    for (const x of alsoIn(c.uses)) passed.add(x);
  };
  const best = (ok: (c: Candidate) => boolean) =>
    candidates
      .filter((c) => !chosen.includes(c) && !keys.has(c.key) && ok(c))
      .map((c) => ({ c, s: (score(c) + extra(c) + 1) * luck.get(c)! }))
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
        const page = (whole: boolean): Page => {
          const x = c.make(whole);
          const hidden = c.hidden(x);
          const covers = [...coverOf(c)].filter((code) => !hidden.has(code));
          const used = alsoIn(c.uses).filter((code) => !c.mistakes.includes(code) && !hidden.has(code));
          return { x, tested: [...new Set([...c.mistakes, ...covers, ...used])].filter((code) => !hidden.has(code)), covers, used };
        };
        // (one that would test nothing without its mistakes comes with them)
        const p = page(false);
        return p.tested.some(input.graded ?? (() => true)) ? p : page(true);
      }),
  );

  // Items still open: a translation Kappa got right, from a short sentence the student can read that has them.
  covered.clear();
  for (const p of pages) for (const x of p.covers) covered.add(x);
  for (let room = NOTEBOOK.pages + NOTEBOOK.extra - pages.length; room > 0; room--) {
    // (what no page has comes first; then, with room left, those whose turn is a sentence though a page has them)
    const waits = (x: string) => waiting.has(x) && !seen.has(turns.get(x)!.sentence!.ja);
    const open = [...weight.keys()].filter((x) => waits(x) || !covered.has(x)).sort((a, b) => Number(covered.has(a)) - Number(covered.has(b)) || weight.get(b)! - weight.get(a)!);
    const s = open
      .map((x) => {
        const all = sentences.filter((s) => !seen.has(s.ja) && sentenceCover(s).has(x)).sort((a, b) => a.ja.length - b.ja.length);
        // (while more is due than fits, one of those that use the most of it)
        const more = (s: BuiltSentence) => alsoIn(usesOf(s)).filter((c) => !passed.has(c)).length;
        const most = Math.max(0, ...all.map(more));
        if (most) return all.find((s) => more(s) === most);
        const mine = all.slice(0, SENTENCES);
        const turn = turns.get(x)?.sentence;
        return turn && mine.includes(turn) ? turn : mine[(input.times?.get(x) ?? 0) % mine.length];
      })
      .find(Boolean);
    if (!s) break;
    const x = rightPage(s);
    seen.add(s.ja);
    if (!x) continue;
    const cover = [...sentenceCover(s)];
    for (const c of cover) covered.add(c);
    const used = alsoIn(usesOf(s));
    for (const c of used) passed.add(c);
    // (with the other translations, before the essays)
    const essays = pages.findIndex((p) => p.x.kind === "mark" && p.x.page === "essay");
    pages.splice(essays < 0 ? pages.length : essays, 0, { x, tested: [...cover, ...used], covers: cover, used });
  }
  return pages;
}
