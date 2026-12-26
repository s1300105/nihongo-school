/**
 * The memory review (Practice → Review, docs/ゲームと学び方.md): the items due again (words, grammar points, kana,
 * mixed). A student who reads every kana corrects Kappa's notebook: twelve pages, for items missed, learned lately and
 * learned long ago (lib/lesson/boxes.ts, lib/lesson/notebook.ts). While kana are being learned, each item is asked in a
 * way that fits how well it is held, from the same exercise parts as place lessons (lib/lesson/kit.ts):
 *
 *   weak (new to memory, under 2 days, just forgotten): recognise it — meaning, picture, hear it; a grammar point
 *     in a sentence to understand; a kana heard among others
 *   mid (2–10 days): produce it from a choice — the word for a meaning or picture, its reading, true or false; a
 *     grammar point's particle filled in, its sentence built from tiles; a kana's sound
 *   strong (10 days or more): write the word, write what you hear; build the sentence you hear, find the wrong
 *     particle
 */
import type { PlaceData } from "./place";
import type { BuiltPlace, BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { rng, shuffle, type Exercise } from "./build";
import { makeKit, PARTICLES, type Kit } from "./kit";
import { kanaNear, kanaNearBy } from "./near";
import { soundOf } from "./sound";
import { makeBoxes, type ItemPlace } from "./boxes";
import { makeNotebook, type Page } from "./notebook";
import { type Held, strengthOf, type Strength } from "@/lib/memory";
import { readsSentence } from "./readable";

/** Items in one review while kana are being learned: at most this many due, and at least this many (topped up with the nearest and weakest). */
export const REVIEW_MAX = 10;
export const REVIEW_MIN = 6;
/** What to say is still due after a review: of those due before it, all it gave no grade. Enough for another one, or 0
 * (nothing is said of a few). `dueTested`: the items due that its exercises test. */
export function leftAfter(dueCount: number, dueTested: readonly string[], grades: ReadonlyMap<string, unknown>): number {
  const left = dueCount - new Set(dueTested.filter((c) => grades.has(c))).size;
  return left >= REVIEW_MIN ? left : 0;
}

type Kana = NonNullable<PlaceData["content"]["kana"]>[number];
type Grammar = PlaceData["content"]["grammar"][number];
export type ReviewItem = { code: string; kind: "word" | "grammar" | "kana"; due: boolean; strength: Strength };

/** What the review can ask about: the content's words, grammar points and kana letters (not kana rules). */
export function reviewables(places: readonly PlaceData[]) {
  const words = new Map<string, BuiltWord>();
  const grammar = new Map<string, Grammar>();
  const kana = new Map<string, Kana>();
  for (const p of [...places].sort((a, b) => a.seq - b.seq)) {
    for (const w of p.content.words) words.set(w.code, w);
    for (const g of p.content.grammar) grammar.set(g.code, g);
    for (const k of p.content.kana ?? []) if (!k.rule) kana.set(k.code, k);
  }
  return { words, grammar, kana };
}

/**
 * The items to review now: those due (an item met but not yet in memory counts as due), most overdue first, at
 * most REVIEW_MAX; when fewer than REVIEW_MIN are due, the nearest and weakest of the rest are added ("practise
 * anyway"). `dueCount` is how many are due in all, `rest` those of them there is no room for.
 */
export function pickReview(
  met: Iterable<string>,
  memory: ReadonlyMap<string, Omit<Held, "code">>,
  now: Date,
  first: ReadonlySet<string> = new Set(),
) {
  const t = now.getTime();
  const all = [...new Set(met)].map((code) => {
    const m = memory.get(code);
    const dueAt = m ? new Date(m.due_at).getTime() : -Infinity;
    return { code, dueAt, m };
  });
  // (`first`: what was missed at the tengu's gate, asked before anything else in the review after a failed test)
  const due = all
    .filter((x) => x.dueAt <= t || first.has(x.code))
    .sort((a, b) => Number(first.has(b.code)) - Number(first.has(a.code)) || a.dueAt - b.dueAt || a.code.localeCompare(b.code));
  const picked = due.slice(0, REVIEW_MAX).map((x) => ({ code: x.code, due: true, m: x.m }));
  if (picked.length < REVIEW_MIN) {
    // Not due yet: sooner first, and weak ones (low stability, often forgotten) before strong ones.
    const score = (x: (typeof all)[number]) => (x.dueAt - t) / 86_400_000 + (x.m?.stability ?? 0) / 4 - (x.m?.lapses ?? 0) * 2;
    const rest = all.filter((x) => x.dueAt > t).sort((a, b) => score(a) - score(b) || a.code.localeCompare(b.code));
    for (const x of rest.slice(0, REVIEW_MIN - picked.length)) picked.push({ code: x.code, due: false, m: x.m });
  }
  return { items: picked.map((x) => ({ code: x.code, due: x.due, strength: strengthOf(x.m ?? null) })), dueCount: due.length, rest: due.slice(REVIEW_MAX).map((x) => x.code) };
}

type RankCodes = { rank: string; codes: readonly string[] };
type DueTimes = ReadonlyMap<string, Pick<Held, "due_at">>;

/** How many of a rank's items are due (one met but not in memory yet is). */
export const dueOf = (r: RankCodes, memory: DueTimes, now: Date) =>
  r.codes.filter((c) => new Date(memory.get(`${r.rank}|${c}`)?.due_at ?? 0).getTime() <= now.getTime()).length;

/**
 * Which rank a review works from, when the student has met items of several (`codes`: what each rank
 * could ask about). The rank with the most due: a student who has gone on to N4 gets N4 while more of it waits, and
 * N5 again once more of N5 does. When nothing is due anywhere, or as many, the highest rank with enough to ask.
 */
export function pickRank(ranks: readonly RankCodes[], memory: DueTimes, now: Date): string | null {
  const all = ranks
    .filter((r) => r.codes.length)
    .map((r) => ({
      rank: r.rank,
      due: dueOf(r, memory, now),
      enough: r.codes.length >= REVIEW_MIN,
    }));
  // (n4 before n5: the lower the number, the higher the rank)
  all.sort((a, b) => Number(b.enough) - Number(a.enough) || b.due - a.due || a.rank.localeCompare(b.rank));
  return all[0]?.rank ?? null;
}

export type ReviewInput = {
  places: (PlaceData & { townNumber?: number })[]; // the rank's places that have content
  met: Set<string>; // items the student has met (in lessons or reviews)
  /** Items of the ranks below, taken as known for reading only (at N4, a sentence's N5 words): never asked or graded. */
  known?: ReadonlySet<string>;
  memory: ReadonlyMap<string, Held>;
  now: Date;
  seed: number;
  gated: boolean; // not every kana learned yet: no sentence cut into pieces, no notebook
  first?: ReadonlySet<string>; // items to ask before anything else (missed at the gate, after a failed test)
  finished?: ReadonlySet<number>; // the places the student has finished (their seq): what counts as learned lately
  turn?: number; // how many reviews of this rank came before: whose turn it is among the towns
};

export type BuiltReview = {
  exercises: Exercise[]; // the review: Kappa's notebook (kinds "fix" and "mark"), or while kana are learned, questions
  tested: string[][]; // the items each exercise's answer tests
  about: string[][]; // of those, the items a wrong answer is a mistake in (lib/memory.ts missedFrom)
  boxes?: Page["box"][]; // the box each page of the notebook comes from
  notes: (string | null)[]; // what to show when an exercise is answered wrong
  items: ReviewItem[];
  dueCount: number;
  dueTested: string[]; // those of them the exercises test
  used: string[][]; // of each exercise's items, those due that its page only uses (lib/memory.ts gradesFrom)
  sentences: BuiltSentence[]; // the sentences the student can read (for the homework)
  kit: Kit;
  rand: () => number;
};

/** The sentences the student can read: every word met, and some known form of every grammar point. */
export function readableSentences(places: readonly PlaceData[], met: ReadonlySet<string>): BuiltSentence[] {
  const seen = new Set<string>();
  const out: BuiltSentence[] = [];
  for (const p of [...places].sort((a, b) => a.seq - b.seq))
    for (const s of p.content.sentences) {
      if (seen.has(s.ja)) continue;
      if (readsSentence(s, met)) {
        seen.add(s.ja);
        out.push(s);
      }
    }
  return out;
}

export function buildReview(input: ReviewInput): BuiltReview {
  const rand = rng(input.seed * 53 + 11);
  const { words, grammar, kana } = reviewables(input.places);
  const metHere = [...input.met].filter((c) => words.has(c) || grammar.has(c) || kana.has(c));
  const { items: picked, dueCount, rest } = pickReview(metHere, input.memory, input.now, input.first);
  const isDue = new Set([...picked.filter((x) => x.due).map((x) => x.code), ...rest]);
  const dueOnly = (tested: readonly string[][]) => [...new Set(tested.flat())].filter((c) => isDue.has(c));
  const known = [...words.values()].filter((w) => input.met.has(w.code));
  const reads = input.known?.size ? new Set([...input.met, ...input.known]) : input.met;
  const sentences = readableSentences(input.places, reads);
  const particles = new Set(sentences.flatMap((s) => s.tiles.filter((t) => PARTICLES.has(t))));
  const kit = makeKit({
    rand,
    known,
    wordByCode: words,
    isCore: (k) => k.tier === "use",
    particles,
    sentences,
    gated: input.gated,
    koreKnown: sentences.some((s) => s.ja.startsWith("これは")),
  });
  /** What to show when a question about an item is answered wrong. */
  const noteOf = (code: string): string | null => {
    const w = words.get(code);
    if (w) return w.note ? `${w.label} — ${w.meaning}. ${w.note}` : `${w.label}${w.reading && w.reading !== w.label ? ` (${w.reading})` : ""} — ${w.meaning}`;
    const g = grammar.get(code);
    if (g) return `${g.label}: ${g.explain}`; // (the first point of its detail says the same again)
    const k = kana.get(code);
    return k ? (k.note ?? `${k.label} = ${k.romaji}`) : null;
  };
  const knownKana = [...kana.values()].filter((k) => input.met.has(k.code));
  if (!input.gated) {
    const pages = notebookPages({ ...input, met: reads }, metHere, isDue, kit, rand, sentences);
    // only this rank's items are graded (a page's N5 words are not N4's to remember)
    const mine = (codes: string[]) => codes.filter((c) => words.has(c) || grammar.has(c) || kana.has(c));
    const tested = pages.map((p) => mine(p.tested));
    return {
      exercises: pages.map((p) => p.x),
      tested,
      about: pages.map((p) => mine(p.about)),
      boxes: pages.map((p) => p.box),
      notes: pages.map((p) => {
        return p.x.kind === "fix" || p.x.kind === "mark" ? null : noteOf(p.target!);
      }),
      items: [...new Set(pages.flatMap((p) => p.target ?? []))].map((code) => ({
        code,
        kind: words.has(code) ? "word" : grammar.has(code) ? "grammar" : "kana",
        due: isDue.has(code),
        strength: strengthOf(input.memory.get(code) ?? null),
      })),
      used: pages.map((p) => mine(p.used)),
      dueCount,
      dueTested: dueOnly(tested),
      sentences,
      kit,
      rand,
    };
  }
  const used = new Set<BuiltSentence>();
  const items: ReviewItem[] = [];
  const exercises: Exercise[] = [];
  const tested: string[][] = [];
  const notes: (string | null)[] = [];

  shuffle(picked, rand).forEach((it, turn) => {
    const kind = words.has(it.code) ? "word" : grammar.has(it.code) ? "grammar" : "kana";
    let x: Exercise | null = null;
    if (kind === "word") {
      const w = words.get(it.code)!;
      x = askWord(kit, w, it.strength, turn);
    } else if (kind === "grammar") {
      const g = grammar.get(it.code)!;
      const withIt = sentencesOf(g, sentences);
      const s = [...withIt.filter((y) => !used.has(y)), ...withIt].sort((a, b) => Number(used.has(a)) - Number(used.has(b)))[0];
      if (s) {
        used.add(s);
        x = askGrammar(kit, s, it.strength, turn);
      }
    } else {
      const k = kana.get(it.code)!;
      x = askKana(kit, rand, k, knownKana, it.strength);
    }
    if (!x) return;
    items.push({ ...it, kind });
    exercises.push(x);
    tested.push([it.code]);
    notes.push(noteOf(it.code));
  });
  return { exercises, tested, about: tested, notes, items, dueCount, dueTested: dueOnly(tested), used: [], sentences, kit, rand };
}

/** The review as Kappa's notebook: its pages, and what each tests. */
function notebookPages(input: ReviewInput, met: readonly string[], due: ReadonlySet<string>, kit: Kit, rand: () => number, sentences: readonly BuiltSentence[]): Page[] {
  const at = new Map<string, ItemPlace>();
  for (const p of [...input.places].sort((a, b) => a.seq - b.seq))
    for (const i of [...p.content.words, ...p.content.grammar, ...(p.content.kana ?? [])]) if (!at.has(i.code)) at.set(i.code, { seq: p.seq, town: p.townNumber ?? 0 });
  const { words, grammar, kana } = reviewables(input.places);
  const metKana = [...kana.values()].filter((k) => met.includes(k.code));
  const strengthOfCode = (code: string) => strengthOf(input.memory.get(code) ?? null);
  const missed = new Set(met.filter((c) => typeof input.memory.get(c)?.missed_right === "number" || input.first?.has(c)));
  const unsure = new Set([...missed, ...met.filter((c) => input.memory.get(c)?.last_grade === 1)]);
  // (chosen or put together, never only heard, as the kana below)
  const askAlone = new Map<string, () => Exercise>();
  for (const code of unsure) {
    const w = words.get(code);
    const turn = (input.memory.get(code)?.reps ?? 0) % 2;
    if (w) askAlone.set(code, () => askWord(kit, w, "mid", turn));
    else if (grammar.has(code)) {
      const own = sentencesOf(grammar.get(code)!, sentences);
      if (own.length) askAlone.set(code, () => askForm(kit, own[Math.floor(rand() * own.length)], grammar.get(code)!.label));
    }
  }
  return makeNotebook({
    places: input.places,
    met: input.met,
    boxes: (can) => makeBoxes({ codes: met.filter(can), at, memory: input.memory, due, first: input.first, finished: input.finished, turn: input.turn ?? 0 }),
    due,
    missed,
    unsure,
    askAlone,
    strong: new Set([...input.met].filter((c) => strengthOfCode(c) === "strong")),
    kanaLabels: new Map(metKana.map((k) => [k.code, k.label])),
    // (its sound picked, never only heard: with the sound off a question to hear is skipped)
    askKana: (code) => askKana(kit, rand, kana.get(code)!, [...kana.values()], strengthOfCode(code) === "weak" ? "mid" : strengthOfCode(code)),
    times: new Map(met.map((c) => [c, input.memory.get(c)?.reps ?? 0])),
    rand,
  });
}

/** A word asked the way its strength calls for (words to know only are never written). */
export function askWord(kit: Kit, w: BuiltWord, strength: Strength, turn: number): Exercise {
  if (strength === "weak") return [() => kit.pictureOf(w) ?? kit.meaningOf(w), () => kit.meaningOf(w), () => kit.hear(w)][turn % 3]();
  if (strength === "strong" && w.tier === "use") {
    const x = turn % 2 === 0 ? kit.typeOf(w) : kit.listenTypeOf(w);
    if (x) return x;
  }
  return [
    () => kit.wordOfPicture(w) ?? kit.wordFor(w),
    () => kit.wordFor(w),
    () => kit.readingOf(w) ?? kit.wordFor(w),
    () => kit.trueFalseOf(w) ?? kit.wordFor(w),
  ][turn % 4]();
}

/** A grammar point asked through one of its sentences. */
export function askGrammar(kit: Kit, s: BuiltSentence, strength: Strength, turn: number): Exercise {
  if (strength === "weak") return kit.sentenceMeaning(s);
  if (strength === "mid") return (turn % 2 === 0 ? kit.fillOf(s, "particle") : null) ?? kit.build(s, false);
  return (turn % 2 === 0 ? kit.build(s, true) : kit.spotOf(s)) ?? kit.build(s, true);
}

/** The sentences that show a grammar point for certain. One particle has several uses, and a sentence is tagged with all it may
 * be (八時に: a time, but also a place to go or what to get on): so the examples written for the point come first, then the
 * sentences where it can be nothing else, then (で) those with the noun of an example: バスで is a means, 駅で a place. */
export function sentencesOf(g: BuiltPlace["grammar"][number], sentences: readonly BuiltSentence[]): BuiltSentence[] {
  const withIt = sentences.filter((s) => s.grammar.some((alts) => alts.includes(g.code)));
  const examples = [...g.examples, ...(g.detail?.examples ?? [])].map((e) => e.ja);
  const own = withIt.filter((s) => examples.includes(s.ja));
  if (own.length) return own;
  const certain = withIt.filter((s) => s.grammar.some((alts) => alts.length === 1 && alts[0] === g.code));
  if (certain.length) return certain;
  const nouns = examples.flatMap((ja) => /^[^はがをにへとも、。]+で/.exec(ja)?.[0] ?? []);
  return withIt.filter((s) => nouns.some((n) => s.ja.includes(n)));
}

/** A grammar point asked so that its own form is what the student gives: a particle taught by itself (を, で（場所）) is the
 * gap; any other form is put together with its sentence (the gap could be at any particle beside it: 水を飲んだほうがいい). */
export function askForm(kit: Kit, s: BuiltSentence, label: string): Exercise {
  const names = label.replace(/（.*?）/g, "").split("／").map((x) => x.replace(/[〜 ]/g, ""));
  const own = names.every((x) => PARTICLES.has(x)) && s.tiles.filter((t) => names.includes(t)).length === 1;
  return (own ? kit.fillOf(s, "particle", new Set(names)) : null) ?? kit.build(s, false);
}

/** A kana letter: heard among others while weak, then its sound picked. */
function askKana(kit: Kit, rand: () => number, k: Kana, knownKana: Kana[], strength: Strength): Exercise | null {
  const same = knownKana.filter((x) => x.script === k.script && soundOf(x.label) !== soundOf(k.label) && x.romaji !== k.romaji);
  if (strength === "weak") {
    const others = kit.nearest(same, (x) => Number(kanaNear(k.label, x.label))).slice(0, 3);
    if (others.length < 2) return null;
    const all = shuffle([k, ...others], rand);
    return { kind: "listen", say: k.label, options: all.map((x) => x.label), answer: all.indexOf(k), meaning: k.romaji };
  }
  const o = kit.options(k.romaji, same.map((x) => x.romaji), 3, kanaNearBy(k, same));
  if (o.options.length < 3) return null;
  return { kind: "choice", label: "Which sound is this?", prompt: k.label, promptJa: true, sayAfter: k.label, options: o.options, optionsJa: false, answer: o.answer, correct: `${k.label} = ${k.romaji}` };
}
