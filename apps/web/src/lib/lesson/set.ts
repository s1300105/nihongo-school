/**
 * The ten lessons of a place (three squares) in one fixed shape (docs/教材の構成.md, 3.5; the user, 2026-12-25): every
 * place asks the same kinds of question in the same order, ten kinds in all, and the student makes more of the answers
 * on each square — about 40, 55 and 75 in 100. For now only at the market town (./rules.ts, with the numbers). Where a question cannot be
 * made from one sentence, another sentence is taken, not another kind of question. The first time through, a few
 * questions on earlier places' words are the student's own; the rest is the same for everyone. Pure and seeded.
 */
import type { BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { type Exercise, isGraded, type Line, rng, shuffle } from "./build";
import { KANJI } from "./kit";
import { pickWaiting } from "./mix";
import { lessonOrder, MAX_PRACTICE } from "./order";
import { type BuiltLesson, cardOf, shownWrong, SPEAKER } from "./place";
import { ownLessons, partsOf, passedBy, type PracticeInput, unmetIn, usedIn } from "./practice";
import { practised, readsSentence } from "./readable";
import { recallRun } from "./recall";
import { RECENT } from "./rules";
import { plain } from "./tiles";

/** The kinds of question made from one sentence. */
type Ask = "meaning" | "hear" | "reading" | "gap" | "build" | "heardBuild" | "type";
/** ... and those made from several, or from words. */
type Kind = Ask | "say" | "recall" | "match";
/** A row of questions of one kind: how many, and how many of them are the student's own (words of earlier places). */
type Row = readonly [kind: Kind, n: number, own?: number];

/** The lessons with nothing new, by their place in the order they are played (3 to 10; 4 and 5 bring new words instead
 * where the place has many: ./rules.ts). No kind goes on for more than SAME_KIND questions, and the share of the
 * student's own is PAST's for the square. */
export const ROWS: Record<number, readonly Row[]> = {
  // Square 1
  3: [["meaning", 4, 1], ["reading", 1], ["meaning", 3], ["reading", 2, 1], ["build", 4, 1], ["gap", 2], ["build", 4, 1]],
  // Square 2
  4: [["hear", 4, 1], ["heardBuild", 3, 1], ["hear", 4, 1], ["heardBuild", 4, 1], ["gap", 2, 1], ["heardBuild", 3, 1]],
  5: [["meaning", 3, 1], ["gap", 3, 1], ["build", 2], ["meaning", 2, 1], ["gap", 4, 1], ["build", 3, 1], ["type", 3, 1]],
  6: [["meaning", 3, 1], ["build", 4, 2], ["meaning", 1, 1], ["build", 4, 1], ["meaning", 1], ["build", 4, 1], ["say", 1], ["build", 1], ["say", 1]],
  // Square 3
  7: [["meaning", 4, 2], ["build", 3, 1], ["gap", 3, 1], ["build", 4, 2], ["type", 4, 1], ["build", 2, 1]],
  8: [["hear", 2, 1], ["heardBuild", 4, 2], ["hear", 1], ["heardBuild", 3, 1], ["gap", 1], ["heardBuild", 4, 2], ["hear", 1, 1], ["heardBuild", 3, 1], ["gap", 1]],
  9: [["recall", 1], ["type", 3, 2], ["build", 3, 1], ["say", 1], ["type", 3, 2], ["build", 1, 1], ["say", 1], ["build", 1], ["say", 1]],
  10: [["match", 1], ["build", 3, 1], ["gap", 2, 1], ["build", 4, 2], ["recall", 1], ["build", 3, 2], ["gap", 1, 1], ["recall", 1]], // (then the scene)
};

/** Sentences said aloud in one question, and words in one match. */
const SAY_EACH = 3;
const PAIRS = 4;
/** Earlier words' questions at the end of a lesson with new words. */
const REVIEW: readonly Ask[] = ["build", "heardBuild", "build"];
/** The fewest pieces of a sentence to be put in order. */
const PIECES = 3;

export type SetInput = Omit<PracticeInput, "index" | "practice" | "upTo"> & { lesson: number };

/** Where a lesson stands among its place's, from 1 to 10. */
export const placeInSet = (lesson: number) => lessonOrder(MAX_PRACTICE).indexOf(lesson) + 1;

export function buildSetLesson(input: SetInput): BuiltLesson {
  const n = placeInSet(input.lesson);
  const base: PracticeInput = { ...input, index: 0, practice: MAX_PRACTICE, ...(input.lesson === 3 ? {} : { upTo: input.lesson }) };
  const brings = input.place.content.words.some((w) => w.lesson === input.lesson);
  // (everyone's part is made without looking at the student)
  const all = brings ? newWords({ ...base, back: undefined }, input.lesson) : practice({ ...base, back: undefined }, n);
  const lesson = fillOwn(base, n, all);
  if (!input.firstTime) lesson.shared.fill(false);
  const cards = passedBy(base, lesson, wordSteps(lesson));
  return {
    exercises: [...cards.exercises, ...lesson.exercises],
    tested: [...cards.tested, ...lesson.tested],
    shared: [...cards.exercises.map(() => false), ...lesson.shared],
    items: [...cards.items, ...lesson.items],
  };
}

type Parts = ReturnType<typeof partsOf>;
/** A question, what it counts as met, and what its answer tests. */
type Made = { x: Exercise; items: readonly string[]; tests: readonly string[] };
/** A place kept for a question of the student's own. */
type Slot = Made | { own: Ask };

/** A question of this kind on this sentence (`only`: the word to be typed or read), or null when there is none. */
function ask({ kit, words, codesOf, own }: Parts, kind: Ask, s: BuiltSentence, only?: BuiltWord): Made | null {
  const codes = codesOf(s);
  const whole = (x: Exercise | null): Made | null => (x && !("options" in x && x.options.length < 3) ? { x, items: codes, tests: codes } : null);
  const onWord = (make: (w: BuiltWord) => Exercise | null): Made | null => {
    // (this place's words first)
    const mine = only ? [only] : [...new Set(s.words)].flatMap((c) => words.get(c) ?? []).sort((a, b) => Number(own.has(b.code)) - Number(own.has(a.code)));
    for (const w of mine) {
      kit.focus(s.ja);
      const x = make(w);
      kit.focus(null);
      if (x && sentenceOf(x) === s.ja) return { x, items: codes, tests: [w.code] };
    }
    return null;
  };
  switch (kind) {
    case "meaning":
      return whole(kit.sentenceMeaning(s));
    case "hear":
      return whole(kit.heardMeaning(s));
    case "gap":
      return whole(kit.fillOf(s, "particle") ?? kit.fillOf(s, "word"));
    case "build":
    case "heardBuild":
      return s.tiles.length >= PIECES ? whole(kit.build(s, kind === "heardBuild")) : null;
    case "reading":
      return onWord((w) => kit.readingOf(w));
    case "type":
      // (words to know only are never asked to be written)
      return onWord((w) => (w.tier === "know" ? null : kit.typeOf(w)));
  }
}

/** The sentence a question is on. */
const sentenceOf = (x: Exercise): string | undefined =>
  x.kind === "choice" ? x.prompt : x.kind === "build" ? x.answer : x.kind === "comprehend" ? x.lines[0]?.ja : x.kind === "intro" ? x.phrase.exampleJa : "say" in x ? x.say : undefined;

/** A word of an earlier place never met, after its card: the same steps as a new word's — its meaning, then a sentence
 * with it heard and another built — before the lesson goes on to other sentences (the user, 2026-12-27: あなた was shown,
 * and came in a sentence only ten questions later). Sentences the lesson has not are taken first. */
const wordSteps =
  (lesson: BuiltLesson) =>
  (parts: Parts, w: BuiltWord, known: ReadonlySet<string>): Made[] => {
    const inLesson = new Set(lesson.exercises.map((x) => plain(sentenceOf(x) ?? "")));
    const pool = [...parts.mine, ...parts.old]
      .filter((s) => s.words.includes(w.code) && readsSentence(s, known))
      .sort((a, b) => Number(inLesson.has(plain(a.ja))) - Number(inLesson.has(plain(b.ja))) || a.tiles.length - b.tiles.length);
    const out: Made[] = [{ x: parts.kit.meaningAlone(w), items: [w.code], tests: [w.code] }];
    const taken = new Set<string>();
    for (const kind of ["hear", "build"] as const)
      for (const s of pool) {
        const m = taken.has(plain(s.ja)) ? null : ask(parts, kind, s);
        if (!m) continue;
        taken.add(plain(s.ja));
        out.push(m);
        break;
      }
    return out;
  };

const diceOf = (input: PracticeInput, n: number, extra = 0) => rng((input.seed + extra) * 211 + input.place.seq * 17 + n);

const sayOf = (ss: readonly BuiltSentence[], codesOf: Parts["codesOf"]): Made => ({
  x: { kind: "say", unit: "sentence", items: ss.map((s) => ({ text: s.ja, en: s.en, answers: [s.ja, ...s.accepted] })) },
  items: ss.flatMap(codesOf),
  tests: [],
});

const matchOf = (ws: readonly BuiltWord[], rand: () => number): Made | null => {
  const pick = ws.filter((w, i, all) => all.findIndex((o) => o.meaning === w.meaning || o.label === w.label) === i).slice(0, PAIRS);
  if (pick.length < 2) return null;
  const pairs = shuffle(pick, rand).map((w) => ({ ja: w.label, en: w.meaning, code: w.code, ...(KANJI.test(w.label) && w.reading !== w.label ? { reading: w.reading } : {}) }));
  return { x: { kind: "match", pairs }, items: pick.map((w) => w.code), tests: [] };
};

/** A lesson with new words (its number). Each new word: its card, its meaning, a sentence with it heard, a sentence with it built — of words
 * known by then alone. The cards come each time the lesson is played: it is the lesson of these words, and without them
 * it would not look so (the user, 2026-12-26). Then the new grammar, each point in a sentence whose meaning is asked; a match, gaps, sentences
 * built, some said aloud; last, earlier words. */
function newWords(input: PracticeInput, n: number): Slot[] {
  const rand = diceOf(input, n);
  const parts = partsOf(input, rand);
  const { here, taught, mine, old, kit, codesOf } = parts;
  const fresh = here.words.filter((w) => w.lesson === n);
  const points = here.grammar.filter((g) => g.lesson === n);
  const known = new Set([...taught].filter((c) => !fresh.some((w) => w.code === c) && !points.some((g) => g.code === c)));
  kit.only((s) => readsSentence(s, known), known);
  const out: Slot[] = [];
  const used = new Map<string, number>();
  const use = (m: Made) => {
    out.push(m);
    kit.shown(m.x);
    const ja = sentenceOf(m.x);
    if (ja) used.set(ja, (used.get(ja) ?? 0) + 1);
  };
  /** The sentences on the last screens. */
  const justShown = () => out.slice(-2).map((m) => ("x" in m ? plain(sentenceOf(m.x) ?? "") : ""));
  /** The sentence least used and not on the last screens, then the shortest that can be asked so. */
  const from = (pool: readonly BuiltSentence[], kind: Ask, codes: (s: BuiltSentence) => string[] = codesOf): Made | null => {
    const last = justShown();
    const order = pool
      .map((s) => ({ s, at: 100 * (used.get(s.ja) ?? 0) + (last.includes(plain(s.ja)) ? 1000 : 0) + s.tiles.length + 2 * rand() }))
      .sort((a, b) => a.at - b.at);
    for (const { s } of order) {
      const m = ask(parts, kind, s);
      if (m) return { ...m, items: codes(s), tests: codes(s) };
    }
    return null;
  };
  // (new grammar is first met in a sentence whose meaning is asked, its English among the choices)
  const brought = new Set<string>();
  const ofLesson = points.map((g) => g.code);
  const bring = (s: readonly string[]) => {
    for (const c of s) if (ofLesson.includes(c)) known.add(c), brought.add(c);
  };
  // Words whose sentence to build is only the one just read and heard (これは何ですか): it would be copied from the last
  // screen, so it is built after the next word's questions instead.
  let later: BuiltWord[] = [];
  const buildWith = (w: BuiltWord, must: boolean): boolean => {
    const readable = (ss: readonly BuiltSentence[]) => ss.filter((s) => s.words.includes(w.code) && readsSentence(s, known));
    const withWord = readable(mine).some((s) => s.tiles.length >= PIECES) ? readable(mine) : [...readable(mine), ...readable(old)];
    const m = from(withWord, "build", (s) => practised(s, known));
    if (m && !must && justShown().includes(plain(sentenceOf(m.x) ?? ""))) return false;
    if (m) use(m);
    return true;
  };
  fresh.forEach((w, i) => {
    known.add(w.code);
    const readable = (ss: readonly BuiltSentence[], by: ReadonlySet<string> = known) => ss.filter((s) => s.words.includes(w.code) && readsSentence(s, by));
    const now = (s: BuiltSentence) => practised(s, known);
    // (its example has no grammar of this lesson: that is met in a sentence whose meaning is asked)
    use({ x: cardOf(kit, w, i, false).x, items: [w.code], tests: [] });
    // Its meaning: of the word alone; or, when nothing can be built with it but by this lesson's grammar (これ), of such a
    // sentence, which brings the grammar with it.
    const buildable = [...readable(mine), ...readable(old)].some((s) => s.tiles.length >= PIECES);
    const withPoint = buildable ? null : from(readable(mine, new Set([...known, ...ofLesson])).filter((s) => s.tiles.length >= PIECES), "meaning");
    if (withPoint) {
      use(withPoint);
      bring(withPoint.items);
    } else use({ x: kit.meaningAlone(w), items: [w.code], tests: [w.code] });
    const withWord = readable(mine).some((s) => s.tiles.length >= PIECES) ? readable(mine) : [...readable(mine), ...readable(old)];
    const heard = from(withWord, "hear", now);
    if (heard) use(heard);
    later = [...later, w].filter((x) => !buildWith(x, false));
  });
  for (const w of later) buildWith(w, true);
  kit.only(null);

  for (const g of points) {
    if (brought.has(g.code)) continue;
    const m = from(mine.filter((s) => codesOf(s).includes(g.code)), "meaning");
    if (m) use(m);
    // (a point no sentence of the place has yet is met all the same: it is in the student's grammar from now on)
    else if (out.length) out[out.length - 1] = { ...(out[out.length - 1] as Made), items: [...(out[out.length - 1] as Made).items, g.code] };
    bring(m?.items ?? []);
  }
  const match = matchOf(shuffle(fresh, rand), rand);
  if (match) use(match);
  // The sentences with this lesson's words and grammar, those not read yet first.
  const lessons = new Set([...fresh, ...points].map((x) => x.code));
  const pool = mine.filter((s) => codesOf(s).some((c) => lessons.has(c)));
  for (let k = 0; k < 2; k++) {
    const m = from(pool, "gap");
    if (m) use(m);
  }
  const built: BuiltSentence[] = [];
  for (let k = 0; k < Math.max(2, Math.round(fresh.length - 2 + (2 * points.length) / 3)); k++) {
    const m = from(pool, "build");
    if (!m) break;
    use(m);
    built.push(mine.find((s) => s.ja === sentenceOf(m.x))!);
  }
  if (built.length) use(sayOf(built.slice(0, SAY_EACH), codesOf));
  return [...out, ...REVIEW.map((own) => ({ own }))];
}

/** Lessons 3 to 10, by their rows. */
function practice(input: PracticeInput, n: number): Slot[] {
  const rand = diceOf(input, n);
  const parts = partsOf(input, rand);
  const { here, words, mine, kit, codesOf, taught } = parts;
  // The place's sentences for this lesson, and then all its others: those the lessons before it asked least, first.
  const lessons = ownLessons(here, mine, n - 2, MAX_PRACTICE, input.seed).map((l) => l.map((a) => a.s));
  const before = new Map<string, number>();
  for (const s of lessons.slice(0, -1).flat()) before.set(s.ja, (before.get(s.ja) ?? 0) + 1);
  const queue = [...new Set([...lessons[lessons.length - 1], ...shuffle([...mine], rand).sort((a, b) => (before.get(a.ja) ?? 0) - (before.get(b.ja) ?? 0))])];
  const taken = new Set<string>();
  const known = [...words.values()].filter((w) => taught.has(w.code));

  // Words written take turns through the place, so that each comes round.
  const writable = here.words.filter((w) => taught.has(w.code) && w.tier !== "know" && !/[〜A-Za-z0-9０-９]/.test(w.label));
  const typedBefore = Object.entries(ROWS).reduce((a, [k, rows]) => a + (Number(k) < n ? sum(rows.filter(([kind]) => kind === "type").map(([, count, own = 0]) => count - own)) : 0), 0);
  let typed = 0;

  const next = (kind: Ask): Made | null => {
    const free = queue.filter((s) => !taken.has(s.ja));
    const take = (s: BuiltSentence, m: Made | null) => {
      if (m) taken.add(s.ja);
      return m;
    };
    if (kind === "type")
      for (let k = 0; k < writable.length; k++) {
        const w = writable[(typedBefore + typed + k) % writable.length];
        for (const s of free.filter((x) => x.words.includes(w.code))) {
          const m = take(s, ask(parts, kind, s, w));
          if (m) {
            typed += k + 1;
            return m;
          }
        }
      }
    for (const s of free) {
      const m = take(s, ask(parts, kind, s));
      if (m) return m;
    }
    return null;
  };

  const out: Slot[] = [];
  const put = (m: Slot | null) => {
    if (!m) return;
    out.push(m);
    if ("x" in m) kit.shown(m.x);
  };
  let said = 0;
  const recalls = sum(ROWS[n].map(([kind, count]) => (kind === "recall" ? count : 0)));
  let recalled = 0;
  const saidWords = new Set<string>();
  for (const [kind, count, own = 0] of ROWS[n]) {
    // (the student's own stand evenly among the row's)
    const mark = new Set(Array.from({ length: own }, (_, i) => Math.floor(((i + 1) * count) / (own + 1))));
    for (let k = 0; k < count; k++) {
      if (kind === "match") put(matchOf(shuffle(here.words, rand), rand));
      else if (kind === "recall") {
        // (this place's words, shared out over the runs of the lesson; those that are too few are filled up with
        // earlier ones, and those said before come last)
        const ws = shuffle(here.words, rng(input.seed * 31 + input.place.seq));
        const half = ws.filter((_, i) => i % recalls === recalled);
        const all = [...half, ...shuffle(known.filter((w) => !parts.own.has(w.code)), rand)];
        const run = recallRun([...all.filter((w) => !saidWords.has(w.code)), ...all.filter((w) => saidWords.has(w.code))], known);
        recalled++;
        for (const c of run?.codes ?? []) saidWords.add(c);
        put(run && { x: run.x, items: run.codes, tests: [] });
      } else if (kind === "say") {
        // (said aloud: the sentences of the lesson, in the order they were built)
        const built = out.flatMap((m) => ("x" in m && (m.x.kind === "build" || m.x.kind === "type") ? (mine.find((s) => s.ja === sentenceOf(m.x)) ?? []) : []));
        const run = built.slice(said, said + SAY_EACH);
        said += run.length;
        // (few are built here between the student's own questions: sentences of the lessons before fill the run)
        for (const s of queue) {
          if (run.length >= SAY_EACH) break;
          if (s.tiles.length < PIECES || taken.has(s.ja)) continue;
          taken.add(s.ja);
          run.push(s);
        }
        if (run.length >= 2) put(sayOf(run, codesOf));
      } else put(mark.has(k) ? { own: kind } : next(kind));
    }
  }
  if (n === 10) out.push(...sceneOf(parts, rand));
  return out;
}

/** The place's scene: heard without its text and asked about, read, and your part of it said aloud. */
function sceneOf({ here, codesOf }: Parts, rand: () => number): Made[] {
  if (!here.dialogue.length) return [];
  const lines: Line[] = here.dialogue.map((l) => ({ name: SPEAKER[l.who] ?? l.who, side: l.who === "you" ? "a" : "b", ja: l.ja, en: l.en }));
  const out: Made[] = [];
  const codes = here.dialogue.flatMap((l) => practisedIn(l, codesOf));
  if (here.questions?.length) {
    const q = here.questions[Math.floor(rand() * here.questions.length)];
    const all = shuffle([q.right, ...q.wrong], rand);
    out.push({ x: { kind: "comprehend", lines, question: q.question, options: all, answer: all.indexOf(q.right) }, items: [], tests: [...new Set(codes)] });
  }
  out.push({ x: { kind: "story", lines }, items: codes, tests: [] });
  const yours = here.dialogue.filter((l, j) => l.who === "you" && !shownWrong(here.dialogue, j)).slice(0, 4);
  if (yours.length) out.push({ x: { kind: "say", unit: "sentence", items: yours.map((l) => ({ text: l.ja, en: l.en, answers: [l.ja] })) }, items: [], tests: [] });
  return out;
}
const practisedIn = (l: { ja: string; en: string; words: string[]; grammar: string[][] }, codesOf: Parts["codesOf"]) => codesOf({ ...l, accepted: [], tiles: [] });

const sum = (ns: readonly number[]) => ns.reduce((a, b) => a + b, 0);

/** The lesson with the student's own questions in their places: sentences of earlier places, for the words that wait
 * most to be met again, in turn one of the last few places' and one of all before those; when nothing waits, any. */
function fillOwn(input: PracticeInput, n: number, slots: readonly Slot[]): BuiltLesson {
  const rand = diceOf(input, n, 1000 + (input.firstTime ? (input.sample ?? 0) : 0));
  const parts = partsOf(input, rand);
  const { own, words, old, kit } = parts;
  const everyones = slots.flatMap((m) => ("x" in m ? [m] : []));
  // (no sentence with a word never met, but those the lesson uses anyway, which are shown first)
  const used = usedIn({ items: everyones.flatMap((m) => [...m.items]), tested: [] });
  const unmet = new Set(unmetIn(input).map((w) => w.code).filter((c) => !used.has(c)));
  const free = old.filter((s) => !s.words.some((c) => unmet.has(c)));
  const need = slots.length - everyones.length;
  const waiting = [...input.waiting].filter(([c]) => words.has(c));
  const recent = new Set(input.earlier.filter((p) => p.seq < input.place.seq && p.seq >= input.place.seq - RECENT).flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => x.code)));
  const pick = (near: boolean, not: readonly { s: BuiltSentence }[]) =>
    need ? pickWaiting(free.filter((s) => !not.some((o) => o.s.ja === s.ja)), new Map(waiting.filter(([c]) => recent.has(c) === near)), own, need * 2, rand) : [];
  const near = pick(true, []);
  const far = pick(false, near);
  const rest = need ? shuffle(free.filter((s) => ![...near, ...far].some((f) => f.s.ja === s.ja)), rand).map((s) => ({ s, code: "" })) : [];
  let turn = 0;
  const askOwn = (kind: Ask, { s, code }: { s: BuiltSentence; code: string }) => {
    const w = words.get(code);
    return (w && (kind === "type" || kind === "reading") ? ask(parts, kind, s, w) : null) ?? ask(parts, kind, s);
  };
  const out: BuiltLesson = { exercises: [], items: [], tested: [], shared: [] };
  const add = (m: Made, shared: boolean) => {
    out.exercises.push(m.x);
    out.items.push(...m.items);
    out.tested.push(isGraded(m.x) && !["match", "say", "recall"].includes(m.x.kind) ? [...new Set(m.tests)] : []);
    out.shared.push(shared);
  };
  for (const [i, slot] of slots.entries()) {
    if ("x" in slot) {
      add(slot, true);
      kit.shown(slot.x);
      continue;
    }
    const after = slots[i + 1];
    kit.ahead(after && "x" in after ? after.x : undefined);
    let m: Made | null = null;
    for (const from of turn++ % 2 ? [far, near, rest] : [near, far, rest]) {
      for (let at = 0; at < from.length && !m; at++) {
        m = askOwn(slot.own, from[at]);
        if (m) from.splice(at, 1);
      }
      if (m) break;
    }
    if (!m) continue;
    add(m, false);
    kit.shown(m.x);
  }
  return out;
}
