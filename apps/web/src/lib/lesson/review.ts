/**
 * The memory review (Practice → Review, docs/ゲームと学び方.md): the items due again (words, grammar points, kana,
 * mixed), each asked in a way that fits how well it is held, from the same exercise parts as place lessons
 * (lib/lesson/kit.ts). Pure and seeded; the server (lib/server/review.ts) loads the student's memory and content.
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
import { makeHomework } from "./homework";
import { strengthOf, type Memory, type Strength } from "@/lib/memory";

/** Items in one review: at most this many due, and at least this many (topped up with the nearest and weakest). */
export const REVIEW_MAX = 10;
export const REVIEW_MIN = 6;
/** Kappa's homework at the end: this many sentences at most, and none when fewer than HOMEWORK_MIN can be made. */
export const HOMEWORK_MAX = 3;
export const HOMEWORK_MIN = 2;
/** Kappa's homework on its own (Practice → Kappa's homework): this many sentences at most. */
export const HOMEWORK_SOLO = 5;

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
 * anyway"). `dueCount` is how many are due in all.
 */
export function pickReview(met: Iterable<string>, memory: ReadonlyMap<string, Pick<Memory, "due_at" | "stability" | "lapses" | "last_grade">>, now: Date) {
  const t = now.getTime();
  const all = [...new Set(met)].map((code) => {
    const m = memory.get(code);
    const dueAt = m ? new Date(m.due_at).getTime() : -Infinity;
    return { code, dueAt, m };
  });
  const due = all.filter((x) => x.dueAt <= t).sort((a, b) => a.dueAt - b.dueAt || a.code.localeCompare(b.code));
  const picked = due.slice(0, REVIEW_MAX).map((x) => ({ code: x.code, due: true, m: x.m }));
  if (picked.length < REVIEW_MIN) {
    // Not due yet: sooner first, and weak ones (low stability, often forgotten) before strong ones.
    const score = (x: (typeof all)[number]) => (x.dueAt - t) / 86_400_000 + (x.m?.stability ?? 0) / 4 - (x.m?.lapses ?? 0) * 2;
    const rest = all.filter((x) => x.dueAt > t).sort((a, b) => score(a) - score(b) || a.code.localeCompare(b.code));
    for (const x of rest.slice(0, REVIEW_MIN - picked.length)) picked.push({ code: x.code, due: false, m: x.m });
  }
  return { items: picked.map((x) => ({ code: x.code, due: x.due, strength: strengthOf(x.m ?? null) })), dueCount: due.length };
}

export type ReviewInput = {
  places: PlaceData[]; // the rank's places that have content
  met: Set<string>; // items the student has met (in lessons or reviews)
  memory: Map<string, Memory>;
  now: Date;
  seed: number;
  gated: boolean; // not every kana learned yet: no sentence cut into pieces, no homework
};

export type BuiltReview = {
  exercises: Exercise[]; // the review, then Kappa's homework (kind "fix")
  tested: string[][]; // the items each exercise's answer tests
  notes: (string | null)[]; // what to show when an exercise is answered wrong
  items: ReviewItem[];
  dueCount: number;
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
      if (s.words.every((c) => met.has(c)) && s.grammar.every((alts) => alts.some((c) => met.has(c)))) {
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
  const { items: picked, dueCount } = pickReview(metHere, input.memory, input.now);
  const known = [...words.values()].filter((w) => input.met.has(w.code));
  const sentences = readableSentences(input.places, input.met);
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
        note = [`${g.label}: ${g.explain}`, g.detail?.points[0]].filter(Boolean).join(" ");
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
  // Kappa's homework: sentences broken where today's weak items are (weaker items weigh more).
  if (!input.gated && exercises.length) {
    const weak = new Map(items.map((it) => {
      const m = input.memory.get(it.code);
      return [it.code, ({ weak: 3, mid: 2, strong: 1 } as const)[it.strength] + Math.min(3, m?.lapses ?? 0)] as const;
    }));
    const hw = makeHomework({
      sentences,
      words,
      known,
      grammarLabels: new Map([...grammar.values()].map((g) => [g.code, g.label])),
      particles,
      weak,
      rand,
      count: HOMEWORK_MAX,
    });
    if (hw.length >= HOMEWORK_MIN)
      for (const h of hw) {
        exercises.push(h.x);
        tested.push(h.codes);
        notes.push(null);
      }
  }
  return { exercises, tested, notes, items, dueCount, sentences, kit, rand };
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
  const same = knownKana.filter((x) => x.script === k.script && x.label !== k.label && x.romaji !== k.romaji);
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

/**
 * Kappa's homework on its own (Practice → Kappa's homework): up to HOMEWORK_SOLO sentences, each broken where the
 * student's items are weakest — every item met, not only today's (weaker, more often forgotten and due ones weigh
 * more). None while kana are being learned, and none when fewer than HOMEWORK_MIN sentences can be broken.
 */
export function buildHomework(input: ReviewInput) {
  const empty = { exercises: [] as Exercise[], tested: [] as string[][], notes: [] as (string | null)[] };
  if (input.gated) return empty;
  const rand = rng(input.seed * 71 + 5);
  const { words, grammar } = reviewables(input.places);
  const known = [...words.values()].filter((w) => input.met.has(w.code));
  const sentences = readableSentences(input.places, input.met);
  const particles = new Set(sentences.flatMap((s) => s.tiles.filter((t) => PARTICLES.has(t))));
  const t = input.now.getTime();
  const weak = new Map(
    [...input.met]
      .filter((c) => words.has(c) || grammar.has(c))
      .map((c) => {
        const m = input.memory.get(c);
        const due = !m || new Date(m.due_at).getTime() <= t;
        return [c, ({ weak: 3, mid: 2, strong: 1 } as const)[strengthOf(m ?? null)] + Math.min(3, m?.lapses ?? 0) + (due ? 1 : 0)] as const;
      }),
  );
  const hw = makeHomework({
    sentences,
    words,
    known,
    grammarLabels: new Map([...grammar.values()].map((g) => [g.code, g.label])),
    particles,
    weak,
    rand,
    count: HOMEWORK_SOLO,
  });
  if (hw.length < HOMEWORK_MIN) return empty;
  return { exercises: hw.map((h) => h.x as Exercise), tested: hw.map((h) => h.codes), notes: hw.map(() => null) };
}
