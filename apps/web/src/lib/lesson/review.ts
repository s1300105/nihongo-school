/**
 * The memory review (Practice → Review, docs/ゲームと学び方.md): the items due again (words, grammar points, kana,
 * mixed). A student who reads every kana corrects Kappa's notebook: his homework, translations and essays chosen to
 * cover those items (lib/lesson/notebook.ts), and after them a question for each kana due that no page has. While kana are being learned, each item is asked in a way that fits
 * how well it is held, from the same exercise parts as place lessons (lib/lesson/kit.ts):
 *
 *   weak (new to memory, under 2 days, just forgotten): recognise it — meaning, picture, hear it; a grammar point
 *     in a sentence to understand; a kana heard among others
 *   mid (2–10 days): produce it from a choice — the word for a meaning or picture, its reading, true or false; a
 *     grammar point's particle filled in, its sentence built from tiles; a kana's sound
 *   strong (10 days or more): write the word, write what you hear; build the sentence you hear, find the wrong
 *     particle
 */
import type { PlaceData } from "./place";
import type { BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { rng, shuffle, type Exercise } from "./build";
import { makeKit, PARTICLES, type Kit } from "./kit";
import { soundOf } from "./sound";
import { makeNotebook } from "./notebook";
import { type Held, strengthOf, type Strength } from "@/lib/memory";
import { readsSentence } from "./readable";

/** Items in one review: at most this many due, and at least this many (topped up with the nearest and weakest). */
export const REVIEW_MAX = 10;
export const REVIEW_MIN = 6;
/** About how long a review is with the kana asked by themselves after the notebook, and how many of those there are at least. */
export const REVIEW_LONG = 12;
export const REVIEW_KANA = 4;

/** What to say is still due after a review (`left`): enough for another one, or 0 (nothing is said of a few). */
export const leftAfter = (r: Pick<BuiltReview, "left">): number => (r.left >= REVIEW_MIN ? r.left : 0);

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
 * Which rank a review or a speed round works from, when the student has met items of several (`codes`: what each rank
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
  places: PlaceData[]; // the rank's places that have content
  met: Set<string>; // items the student has met (in lessons or reviews)
  /** Items of the ranks below, taken as known for reading only (at N4, a sentence's N5 words): never asked or graded. */
  known?: ReadonlySet<string>;
  memory: ReadonlyMap<string, Held>;
  now: Date;
  seed: number;
  gated: boolean; // not every kana learned yet: no sentence cut into pieces, no notebook
  first?: ReadonlySet<string>; // items to ask before anything else (missed at the gate, after a failed test)
};

export type BuiltReview = {
  exercises: Exercise[]; // the review: Kappa's notebook (kinds "fix" and "mark"), or while kana are learned, questions
  tested: string[][]; // the items each exercise's answer tests
  notes: (string | null)[]; // what to show when an exercise is answered wrong
  items: ReviewItem[];
  dueCount: number;
  left: number; // how many of those no exercise tests
  used: string[]; // items due too, tested where the notebook's pages happen to use them (lib/memory.ts gradesFrom)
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
  const leftOf = (tested: readonly string[][]) => {
    const asked = new Set(tested.flat());
    return [...picked.filter((x) => x.due).map((x) => x.code), ...rest].filter((c) => !asked.has(c)).length;
  };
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
  const knownKana = [...kana.values()].filter((k) => input.met.has(k.code));
  if (!input.gated) {
    const notebook = notebookReview({ ...input, met: reads }, picked, new Set(rest.filter((c) => !kana.has(c))), kana, rand);
    // only this rank's items are graded (a page's N5 words are not N4's to remember)
    const tested = notebook.tested.map((t) => t.filter((c) => words.has(c) || grammar.has(c) || kana.has(c)));
    // A kana no page has (ヌ, ヲ… are in none) is asked by itself at the end, or it would stay due for good.
    // (the most overdue first; what is left comes in the next review)
    const has = new Set(tested.flat());
    let room = Math.max(REVIEW_KANA, REVIEW_LONG - notebook.exercises.length);
    for (const it of picked) {
      if (!room) break;
      const k = has.has(it.code) ? undefined : kana.get(it.code);
      // (its sound picked, never only heard: with the sound off a question to hear is skipped)
      const x = k && askKana(kit, rand, k, [...kana.values()], it.strength === "weak" ? "mid" : it.strength);
      if (!x) continue;
      room -= 1;
      notebook.items.push({ ...it, kind: "kana" });
      notebook.exercises.push(x);
      tested.push([it.code]);
      notebook.notes.push(k.note ?? `${k.label} = ${k.romaji}`);
    }
    return { ...notebook, tested, dueCount, left: leftOf(tested), sentences, kit, rand };
  }
  const used = new Set<BuiltSentence>();
  const items: ReviewItem[] = [];
  const exercises: Exercise[] = [];
  const tested: string[][] = [];
  const notes: (string | null)[] = [];

  shuffle(picked, rand).forEach((it, turn) => {
    const kind = words.has(it.code) ? "word" : grammar.has(it.code) ? "grammar" : "kana";
    let x: Exercise | null = null;
    let note: string | null = null;
    if (kind === "word") {
      const w = words.get(it.code)!;
      x = askWord(kit, w, it.strength, turn);
      note = w.note ? `${w.label} — ${w.meaning}. ${w.note}` : `${w.label}${w.reading && w.reading !== w.label ? ` (${w.reading})` : ""} — ${w.meaning}`;
    } else if (kind === "grammar") {
      const g = grammar.get(it.code)!;
      const withIt = sentences.filter((s) => s.grammar.some((alts) => alts.includes(g.code)));
      const s = [...withIt.filter((y) => !used.has(y)), ...withIt].sort((a, b) => Number(used.has(a)) - Number(used.has(b)))[0];
      if (s) {
        used.add(s);
        x = askGrammar(kit, s, it.strength, turn);
        note = `${g.label}: ${g.explain}`; // (the first point of its detail says the same again)
      }
    } else {
      const k = kana.get(it.code)!;
      x = askKana(kit, rand, k, knownKana, it.strength);
      note = k.note ?? `${k.label} = ${k.romaji}`;
    }
    if (!x) return;
    items.push({ ...it, kind });
    exercises.push(x);
    tested.push([it.code]);
    notes.push(note);
  });
  return { exercises, tested, notes, items, dueCount, left: leftOf(tested), used: [], sentences, kit, rand };
}

/** The review as Kappa's notebook: the items it covers, its pages and what each page tests. */
function notebookReview(input: ReviewInput, picked: { code: string; due: boolean; strength: Strength }[], also: ReadonlySet<string>, kana: Map<string, Kana>, rand: () => number) {
  // (what was missed at the gate weighs most: its pages come first)
  const weight = new Map(
    picked.map((it) => [it.code, ({ weak: 3, mid: 2, strong: 1 } as const)[it.strength] + Math.min(3, input.memory.get(it.code)?.lapses ?? 0) + (input.first?.has(it.code) ? 10 : 0)]),
  );
  const strong = new Set([...input.met].filter((c) => strengthOf(input.memory.get(c) ?? null) === "strong"));
  const kanaLabels = new Map(picked.filter((it) => kana.has(it.code)).map((it) => [it.code, kana.get(it.code)!.label]));
  const times = new Map(picked.map((it) => [it.code, input.memory.get(it.code)?.reps ?? 0]));
  const { words, grammar } = reviewables(input.places);
  const graded = (code: string) => words.has(code) || grammar.has(code) || kana.has(code);
  const pages = makeNotebook({ places: input.places, met: input.met, weight, strong, kanaLabels, times, graded, also, rand });
  const covered = new Set(pages.flatMap((p) => p.covers));
  // (an item another page asks about counts there as any other)
  const asked = new Set(pages.flatMap((p) => p.tested.filter((c) => !p.used.includes(c))));
  const used = [...new Set(pages.flatMap((p) => p.used))].filter((c) => !asked.has(c));
  const items: ReviewItem[] = picked
    .filter((it) => covered.has(it.code))
    .map((it) => ({ ...it, kind: words.has(it.code) ? "word" : grammar.has(it.code) ? "grammar" : "kana" }));
  return { exercises: pages.map((p) => p.x), tested: pages.map((p) => p.tested), notes: pages.map((): string | null => null), items, used };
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

/** A kana letter: heard among others while weak, then its sound picked. */
function askKana(kit: Kit, rand: () => number, k: Kana, knownKana: Kana[], strength: Strength): Exercise | null {
  const same = knownKana.filter((x) => x.script === k.script && soundOf(x.label) !== soundOf(k.label) && x.romaji !== k.romaji);
  if (strength === "weak") {
    const others = shuffle(same, rand).slice(0, 3);
    if (others.length < 2) return null;
    const all = shuffle([k, ...others], rand);
    return { kind: "listen", say: k.label, options: all.map((x) => x.label), answer: all.indexOf(k), meaning: k.romaji };
  }
  const o = kit.options(k.romaji, same.map((x) => x.romaji));
  if (o.options.length < 3) return null;
  return { kind: "choice", label: "Which sound is this?", prompt: k.label, promptJa: true, sayAfter: k.label, options: o.options, optionsJa: false, answer: o.answer, correct: `${k.label} = ${k.romaji}` };
}
