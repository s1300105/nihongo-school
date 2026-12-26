/**
 * Kappa's notebook (docs/ゲームと学び方.md): the memory review of a student who reads every kana is made only of
 * pages Kappa wrote, which the student corrects as the teacher:
 *
 *   homework   one sentence with one mistake in it (lib/lesson/homework.ts)
 *   translate  his Japanese for the teacher's English: good Japanese that says something else, now and then right
 *   essay      a few sentences whose mistakes show only against the rest; how many is not said (now and then none)
 *
 * It always has PAGES pages, each made for one item (its `target`), and the items come from three boxes
 * (lib/lesson/boxes.ts): what was missed, what was learned lately, what was learned long ago. An item that keeps coming
 * back meets another page each time (`times`); where few pages are about it, two times in three it is one that uses it and
 * has its mistake elsewhere. Where no other written page uses it, that is a translation Kappa got right, made from a sentence.
 * At most NO_MISTAKE pages have nothing to correct. A page tests its target, the items its mistakes are about, and
 * whatever else is due that it uses (`used`) (not a word only in a mistake Kappa did not make this time: it is nowhere on
 * the page). A kana no page has is asked by itself, as one of the pages.
 * Pure and seeded.
 */
import type { BuiltEssay, BuiltHomework, BuiltSentence } from "@/lib/syllabus/content";
import { sentenceParts } from "@/lib/syllabus/content";
import { shuffle, type Exercise } from "./build";
import { BOX, type Boxes } from "./boxes";
import { fixOf } from "./homework";
import { KANJI, waysOf } from "./kit";
import type { PlaceData } from "./place";
import { readsSentence } from "./readable";

type MarkExercise = Extract<Exercise, { kind: "mark" }>;
type Line = MarkExercise["lines"][number];
type Parts = Line["parts"];

/** How many pages a notebook has, always (the user, 2026-12-26). */
export const PAGES = BOX.missed + BOX.recent + BOX.past;
/** Of them, how many of each kind at least (where the items have such a page), and at most (`right`: translations Kappa
 * got right, made from sentences; `kana`: a kana asked by itself). */
export const NOTEBOOK = { min: { fix: 2, translate: 2, essay: 1 }, max: { fix: 5, translate: 5, essay: 2, right: 2, kana: 5 } } as const;
/** Of them, how many at most have no mistake at all, of whatever kind (the user, 2026-12-26: with five of twelve it was too easy). */
export const NO_MISTAKE = 2;
/** How often Kappa gets a translation right, and how often each mistake of an essay is still there. */
export const TRANSLATE_RIGHT = 0.3;
export const ESSAY_KEEP = 0.75;

export type NotebookInput = {
  places: readonly PlaceData[];
  met: ReadonlySet<string>;
  /** The boxes to take the pages' items from, given which items can be asked. */
  boxes: (can: (code: string) => boolean) => Boxes;
  due: ReadonlySet<string>; // items due: a page that uses them tests them too
  missed?: ReadonlySet<string>; // items marked as missed
  unsure?: ReadonlySet<string>; // items answered wrong last: only a page whose mistake is in them tests them
  askAlone?: ReadonlyMap<string, () => Exercise>; // of those, the words and grammar that can be asked by themselves, where no page is about them
  strong: ReadonlySet<string>; // items held well: their homework is marked right or wrong first
  kanaLabels: ReadonlyMap<string, string>; // the kana met: code → the letter
  askKana?: (code: string) => Exercise | null; // a kana asked by itself
  times?: ReadonlyMap<string, number>; // how often each item was reviewed so far
  rand: () => number;
};
/** `tested`: what its answer tests; `about`: of those, what a wrong answer is a mistake in; `used`: of `tested`, what is only due and there. */
export type Page = { x: Exercise; box: keyof Boxes | "more"; target: string | null; tested: string[]; about: string[]; used: string[] };

type Written = "fix" | "translate" | "essay";
type Kind = Written | "right" | "kana";
/** A page that can be made. `mistakes`: the items its mistakes are about; `blame`: of those, the ones a wrong answer is a mistake in;
 * `vague`: the grammar points only guessed at in the mistake's sentence (に may be of time or of place: usesFor in review.ts);
 * `hidden`: the items of the mistakes it was made without, that are nowhere else on it (`uses`: where else to look). */
type Candidate = { kind: Kind; key: string; mistakes: string[]; blame?: string[]; vague?: string[]; uses: string[]; text: string; make: (whole?: boolean) => Exercise; hidden: (x: Exercise, uses?: readonly string[]) => Set<string> };

/** With this many pages about an item, they alone take turns; with fewer, pages that only use it come in between. */
const ENOUGH_PAGES = 3;
/** Of the sentences that use an item, how many take turns (those that use the most of what is due, then the shortest). */
const SENTENCES = 6;
/** How many items of a place or a town are tried for a page of the kind still missing. */
const TRIED = 12;

const usesOf = (s: { words: string[]; grammar: string[][] }) => [...s.words, ...s.grammar.flat()];

/** The grammar points a sentence may have or not: each has another that is written the same (に: time, place to go, getting on). */
const vagueIn = (s: { grammar: string[][] }) => {
  const certain = new Set(s.grammar.filter((alts) => alts.length === 1).flat());
  return s.grammar.flat().filter((c) => !certain.has(c));
};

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

/** A translation Kappa got right, made from a sentence of a place (for items few written pages are about). */
function rightPage(s: BuiltSentence): MarkExercise {
  const parts = sentenceParts(s.ja, s.tiles)!; // (only sentences that can be cut into pieces come here)
  return { kind: "mark", page: "translate", title: "Kappa's translation", source: s.en, lines: [{ parts, right: s.ja, en: s.en }], say: s.ja };
}

/** The pages Kappa hands in today, homework first, then translations, then essays (and then kana asked by themselves). */
export function makeNotebook(input: NotebookInput): Page[] {
  const { met, due, rand } = input;
  const places = [...input.places].sort((a, b) => a.seq - b.seq);
  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  const hasUnmet = unmetIn(places, met);
  /** A mistake in a particle or an ending is tagged with every grammar point of its sentence: a wrong answer is a mistake
   * only in those of the piece itself, where their names tell (を: G20, not です). */
  const label = new Map(places.flatMap((p) => p.content.grammar.map((g) => [g.code, g.label] as const)));
  const blameOf = (codes: string[], piece: string, fix: string) => {
    const named = codes.filter((c) => [piece, fix].some((x) => x && label.get(c)?.includes(x)));
    return codes.length > 1 && codes.every((c) => label.has(c)) && named.length ? named : codes;
  };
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
          blame: blameOf(h.codes, h.parts[h.wrong].text, h.fix),
          vague: vagueIn(h),
          uses: usesOf(h),
          text: h.ja,
          make: (whole) => fixOf(h, rand, h.codes.length > 0 && h.codes.every((c) => input.strong.has(c)), whole),
          hidden: (x, uses = usesOf(h)) => notShown([{ codes: h.codes, shown: !(x.kind === "fix" && x.grade?.handedRight) }], uses),
        });
    for (const h of p.content.translate ?? [])
      if (readable(met, h.words, h.grammar) && shows(h, h.parts))
        add({
          kind: "translate",
          key: `${h.parts[h.wrong].text}→${h.fix}`,
          mistakes: h.codes,
          blame: blameOf(h.codes, h.parts[h.wrong].text, h.fix),
          vague: vagueIn(h),
          uses: usesOf(h),
          text: h.ja,
          make: (whole) => translatePage(h, rand, whole),
          hidden: (x, uses = usesOf(h)) => notShown([{ codes: h.codes, shown: x.kind === "mark" && !!x.lines[0].mistake }], uses),
        });
    for (const e of p.content.essay ?? [])
      if (e.lines.every((l) => readable(met, l.words, l.grammar) && (!l.mistake || shows(l.mistake, l.parts))))
        add({
          kind: "essay",
          key: e.title + e.lines[0]?.ja,
          mistakes: e.lines.flatMap((l) => l.mistake?.codes ?? []),
          blame: e.lines.flatMap((l) => (l.mistake ? blameOf(l.mistake.codes, l.parts[l.mistake.wrong].text, l.mistake.fix) : [])),
          vague: e.lines.flatMap((l) => (l.mistake ? vagueIn(l) : [])),
          uses: e.lines.flatMap(usesOf),
          text: e.lines.map((l) => l.ja).join(""),
          make: (whole) => essayPage(e, rand, whole),
          hidden: (x, uses = e.lines.flatMap(usesOf)) => notShown(e.lines.flatMap((l, i) => (l.mistake ? [{ codes: l.mistake.codes, shown: x.kind === "mark" && !!x.lines[i].mistake }] : [])), uses),
        });
  }

  const sentences: Candidate[] = places
    .flatMap((p) => p.content.sentences)
    .filter((s) => readable(met, s.words, s.grammar) && !seen.has(s.ja) && seen.add(s.ja) && sentenceParts(s.ja, s.tiles))
    .map((s) => ({ kind: "right", key: s.ja, mistakes: [], uses: usesOf(s), text: s.ja, make: () => rightPage(s), hidden: () => new Set<string>() }));

  const dueKana = [...input.kanaLabels].filter(([code]) => due.has(code) && !input.unsure?.has(code));
  /** What is due that a page has: its words and grammar, and the kana letters in it. */
  const dueIn = (c: Candidate) => [...new Set([...c.mistakes, ...c.uses].filter((x) => due.has(x) && !input.unsure?.has(x))), ...dueKana.filter(([, label]) => c.text.includes(label)).map(([code]) => code)];

  /** What a page's mistakes ask about. (A mistake is tagged with every grammar point of its sentence: not enough for one that is unsure,
   * nor is one that only looks the same.) */
  const asks = (c: Candidate) => c.mistakes.filter((x) => !input.unsure?.has(x) || ((c.blame ?? c.mistakes).includes(x) && !c.vague?.includes(x)));

  // The pages of each item: those about it, and those that only use it.
  const about = new Map<string, Candidate[]>();
  const using = new Map<string, Candidate[]>();
  const put = (m: Map<string, Candidate[]>, code: string, c: Candidate) => void (m.get(code)?.push(c) ?? m.set(code, [c]));
  for (const c of [...candidates, ...sentences]) {
    const mine = new Set(asks(c));
    for (const x of mine) put(about, x, c);
    for (const x of new Set([...c.mistakes, ...c.uses])) if (!mine.has(x)) put(using, x, c);
    for (const [code, label] of input.kanaLabels) if (c.text.includes(label)) put(using, code, c);
  }
  /** A kana no page has, or one that was missed, is asked by itself; so is what is unsure and no page is about. */
  const alone = (code: string) => (input.kanaLabels.has(code) ? !using.has(code) || !!input.missed?.has(code) || !!input.unsure?.has(code) : !about.has(code) && !!input.askAlone?.has(code));
  const askOf = (code: string) => (input.askAlone?.has(code) ? input.askAlone.get(code)!() : (input.askKana?.(code) ?? null));

  const chosen: { c: Candidate; box: Page["box"]; target: string | null }[] = [];
  const keys = new Set<string>();
  const covered = new Set<string>(); // what the pages so far test
  const asked = new Set<string>(); // what they are made for or about
  const count = (k: Kind) => chosen.filter((p) => p.c.kind === k).length;
  // (one time in two, room for a page of another kind without a mistake: else homework and essays would always have one)
  const max = { ...NOTEBOOK.max, right: rand() < 0.5 ? NOTEBOOK.max.right - 1 : NOTEBOOK.max.right };
  const free = (c: Candidate) => !keys.has(c.key) && count(c.kind) < max[c.kind];
  /** Whether a page of this kind leaves room for the kinds there are too few of. */
  const wanted = (k: Kind) => {
    const short = (["fix", "translate", "essay"] as const).filter((w) => count(w) < NOTEBOOK.min[w]);
    const missing = short.reduce((n, w) => n + NOTEBOOK.min[w] - count(w), 0);
    return missing < PAGES - chosen.length || (short as Kind[]).includes(k);
  };
  const take = (c: Candidate, box: Page["box"], target: string | null) => {
    chosen.push({ c, box, target });
    keys.add(c.key);
    for (const x of dueIn(c)) covered.add(x);
    for (const x of [...asks(c), ...(target ? [target] : [])]) {
      covered.add(x);
      asked.add(x);
    }
  };
  /** The page an item meets this time: its turn, or the next that is free. */
  const pageFor = (x: string, ok: (c: Candidate) => boolean): Candidate | undefined => {
    if (alone(x)) {
      const c: Candidate = { kind: "kana", key: x, mistakes: [], uses: [x], text: "", make: () => askOf(x)!, hidden: () => new Set() };
      return free(c) && ok(c) ? c : undefined;
    }
    const pages = about.get(x) ?? [];
    const all = using.get(x) ?? [];
    const most = new Map(all.map((c) => [c, dueIn(c).filter((y) => !covered.has(y)).length]));
    const written = all.filter((c) => c.kind !== "right");
    const inSentences = () => all.filter((c) => c.kind === "right").sort((a, b) => most.get(b)! - most.get(a)! || a.text.length - b.text.length).slice(0, SENTENCES);
    const others = written.length ? written : inSentences();
    const mine = !others.length || (pages.length && input.unsure?.has(x)) || pages.length >= ENOUGH_PAGES ? pages : !pages.length ? others : null;
    const n = input.times?.get(x) ?? 0;
    const turn = (n: number) => (mine ? mine[n % mine.length] : n % 3 === 0 ? pages[(n / 3) % pages.length] : others[(n - 1 - Math.floor(n / 3)) % others.length]);
    const good = (c: Candidate | undefined) => !!c && free(c) && ok(c);
    for (let i = 0; i < 3 * (pages.length + others.length); i++) if (good(turn(n + i))) return turn(n + i);
    return [...pages, ...(input.unsure?.has(x) && pages.length ? [] : others)].find(good);
  };

  const boxes = input.boxes((code) => (alone(code) ? input.askAlone?.has(code) || !!input.askKana?.(code) : about.has(code) || (using.has(code) && !input.unsure?.has(code))));
  /** One page for the first item of a group (a place, a town) that has one: of the kinds still missing, if near the top. */
  const takeFrom = (group: readonly string[], box: Page["box"]): boolean => {
    const open = group.filter((x) => !covered.has(x));
    // (what is not due yet is not brought back early for the sake of the kind, unless nothing here is due)
    const waiting = open.filter((x) => due.has(x));
    for (const [items, ok] of [[(waiting.length ? waiting : open).slice(0, TRIED), wanted], [open, () => true]] as const)
      for (const x of items) {
        const c = pageFor(x, (c) => ok(c.kind));
        if (!c) continue;
        take(c, box, x);
        return true;
      }
    return false;
  };
  /** Up to `n` pages from a box's groups, one from each by turns, from the group `from`. `only`: from those with something still due. */
  const fill = (box: "recent" | "past", n: number, from = 0, only = false) => {
    const groups = boxes[box];
    let got = 0;
    for (let i = from, dry = 0; got < n && dry < groups.length; i++) {
      const g = groups[i % groups.length];
      if ((!only || g.some((x) => due.has(x) && !covered.has(x))) && takeFrom(g, box)) {
        got += 1;
        dry = 0;
      } else dry += 1;
    }
    return got;
  };
  for (const x of boxes.missed) {
    if (chosen.length >= BOX.missed) break;
    const c = asked.has(x) ? undefined : pageFor(x, () => true);
    if (c) take(c, "missed", x);
  }
  fill("recent", BOX.recent - fill("recent", BOX.recent, 0, true));
  fill("past", BOX.past);
  // Room left (few mistakes, or nothing learned long ago yet): more of long ago, then more of lately, what is due first.
  for (const only of [true, false]) {
    fill("past", PAGES - chosen.length, BOX.past, only);
    fill("recent", PAGES - chosen.length, 0, only);
  }
  // (a student who has hardly begun: whatever they can read)
  for (const c of [...shuffle(candidates, rand), ...shuffle(sentences, rand)]) {
    if (chosen.length >= PAGES) break;
    if (!keys.has(c.key) && (c.kind !== "fix" || free(c))) take(c, "more", null);
  }

  // (those made from sentences first: the others can come with their mistakes)
  let clean = NO_MISTAKE - count("right");
  const order: Kind[][] = [["fix"], ["translate", "right"], ["essay"], ["kana"]];
  return order.flatMap((kinds) =>
    chosen
      .filter(({ c }) => kinds.includes(c.kind))
      .map(({ c, box, target }) => {
        const page = (whole: boolean): Page => {
          const x = c.make(whole);
          const hidden = c.hidden(x);
          // (what is unsure is not asked about by a page without the mistake, even where the page has it)
          for (const code of c.hidden(x, [])) if (input.unsure?.has(code)) hidden.add(code);
          const mistakes = [...new Set(asks(c))].filter((code) => !hidden.has(code));
          const goal = target && !hidden.has(target) ? [target] : [];
          const used = dueIn(c).filter((code) => !hidden.has(code) && !mistakes.includes(code) && code !== target);
          const wrong = x.kind === "fix" ? !x.grade?.handedRight : x.kind === "mark" && x.lines.some((l) => l.mistake);
          return { x, box, target, tested: [...new Set([...goal, ...mistakes, ...used])], about: wrong ? mistakes.filter((code) => c.blame?.includes(code)) : goal.filter((code) => c.kind === "kana" || !input.kanaLabels.has(code)), used };
        };
        // (one whose item is only in a mistake Kappa did not make comes with its mistakes)
        const p = page(false);
        if (c.kind === "right" || c.kind === "kana") return p;
        const right = p.x.kind === "fix" ? !!p.x.grade?.handedRight : p.x.kind === "mark" && p.x.lines.every((l) => !l.mistake);
        if ((target ? !p.tested.includes(target) : !p.tested.length) || (right && clean <= 0)) return page(true);
        if (right) clean -= 1;
        return p;
      }),
  );
}
