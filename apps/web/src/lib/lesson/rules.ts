/**
 * The rules a place's lessons are made by (docs/教材の構成.md, 3.6; the user, 2026-12-27): how many new words a lesson
 * brings and where, how much of it goes back over earlier places, how long one kind of question may go on. The numbers
 * stand here alone; rules.test.ts builds every lesson they hold for and checks it. For now the market town's.
 */
import type { BuiltPlace } from "@/lib/syllabus/content";
import { MAX_PRACTICE } from "./order";

/** The practice lessons of a place in the fixed shape: eight lessons in all, two on the last square (the user,
 * 2026-12-27; ten before). The content still says MAX_PRACTICE, and shareOut makes it this. */
export const SET_PRACTICE = 5;

/** Whether a place is taught by these rules, in the fixed shape of eight lessons (./set.ts): the market town alone,
 * until the user has tried it there. `practice`: as its content says, before or after shareOut. */
export const inSetShape = (rank: string, town: number, practice: number) => rank === "n5" && town === 2 && (practice === MAX_PRACTICE || practice === SET_PRACTICE);

/** The most new words, and new grammar points, of one lesson. */
export const NEW_WORDS = 4;
export const NEW_POINTS = 1;
/** The lessons that may bring new words, by their numbers (./order.ts), in the order they are played: the first two of
 * square 1 and of square 2. So each square ends with a lesson of nothing new, and the last has nothing new at all. */
export const NEW_LESSONS: readonly number[] = [1, 2, 5, 6];
/** The most questions of one kind in a row (the user, 2026-12-31: four before, and it felt like one kind after another). */
export const SAME_KIND = 2;
/** The most screens of a lesson with new words. */
export const NEW_SCREENS = 30;
/** Of the questions of a lesson with nothing new, those on earlier places' words, by square (in 100). */
export const PAST = [20, 30, 50] as const;
/** The places before this one whose words take half of those questions; the other half is for all before them. */
export const RECENT = 3;

/** How many lessons bring a place's new words: all four, so that every place's squares 1 and 2 are the same (the user,
 * 2026-12-27), half its words on each. */
export const newLessons = (words: number) => Math.min(NEW_LESSONS.length, Math.max(1, words));

/** Whether what a place teaches in lesson `at` is taught by the end of `lesson` (lesson 3 ends the place). */
export const taughtBy = (at: number, lesson: number) => lesson === 3 || at <= lesson;

/** Sentences a lesson's new word needs without a point, for the point to wait for a later lesson. */
const WITHOUT = 2;
/** The sentences to put in order that the first lesson has for each of its words, for the words to keep their order. */
const EACH = 3;
const PIECES = 3;

/** A place's words and grammar shared out over the lessons that may bring them: the words in their order, as evenly as
 * can be, and one new point to a lesson, unless a lesson's words have hardly a sentence without it (買う: 〜ます, を).
 * Its content is made for two such lessons (lib/syllabus/content.ts), which is what every other place keeps. */
export function shareOut<T extends BuiltPlace>(content: T): T {
  const plain = shared(content, content.words);
  if (plain.n < NEW_LESSONS.length) return plain.content;
  const ours = new Set(content.words.map((w) => w.code));
  const buildable = (known: readonly { code: string }[]) =>
    content.sentences.filter((s) => s.tiles?.length >= PIECES && s.words.every((c) => !ours.has(c) || known.some((w) => w.code === c))).length;
  const first = plain.content.words.filter((w) => w.lesson === NEW_LESSONS[0]);
  if (buildable(first) >= EACH * first.length) return plain.content;
  // (これ, それ, あれ, どれ have hardly a sentence among themselves: each comes with the later word that gives it most)
  const half = Math.ceil(content.words.length / 2);
  const later = content.words.slice(half);
  const order: T["words"] = [];
  for (const w of content.words.slice(0, half)) {
    order.push(w);
    const [most] = later.map((x, i) => ({ i, n: buildable([...order, x]) })).sort((x, y) => y.n - x.n || x.i - y.i);
    if (most) order.push(...later.splice(most.i, 1));
  }
  return shared(content, order).content;
}

/** The same with the words in this order. */
function shared<T extends BuiltPlace>(source: T, inOrder: T["words"]): { content: T; n: number } {
  const content = { ...source, words: inOrder, practice: SET_PRACTICE };
  const n = newLessons(content.words.length);
  const least = Math.floor(content.words.length / n);
  const more = content.words.length % n;
  const words = new Map<string, number>();
  content.words.forEach((w, i) => {
    const inLarger = more * (least + 1);
    words.set(w.code, i < inLarger ? Math.floor(i / (least + 1)) : more + Math.floor((i - inLarger) / Math.max(1, least)));
  });
  const points = new Map(content.grammar.map((g) => [g.code, Math.min(n, g.lesson) - 1]));
  const readable = (s: BuiltPlace["sentences"][number], at: number, without?: string) =>
    s.words.every((c) => (words.get(c) ?? 0) <= at) && s.grammar.every((alts) => alts.some((c) => c !== without && (points.get(c) ?? 0) <= at));
  for (let at = 0; at < n - 1; at++)
    for (const g of [...content.grammar].reverse()) {
      if (points.get(g.code) !== at || [...points.values()].filter((x) => x === at).length <= NEW_POINTS) continue;
      const fresh = content.words.filter((w) => words.get(w.code) === at);
      if (fresh.every((w) => content.sentences.filter((s) => s.words.includes(w.code) && readable(s, at, g.code)).length >= WITHOUT)) points.set(g.code, at + 1);
    }
  // (a point is met in a sentence of its lesson: one that has none readable yet waits for the words it needs)
  for (const g of content.grammar)
    while (points.get(g.code)! < n - 1 && !content.sentences.some((s) => s.grammar.some((alts) => alts.includes(g.code)) && readable(s, points.get(g.code)!))) points.set(g.code, points.get(g.code)! + 1);
  // (a word's card can be opened as soon as it is shown: its other sentences have nothing of a later card or lesson)
  const place = new Map(content.words.map((w, i) => [w.code, i]));
  const moreOf = (w: BuiltPlace["words"][number]) => {
    const can = content.sentences.filter((s) => s.ja !== w.ja && s.words.includes(w.code) && s.words.every((c) => (place.get(c) ?? 0) <= place.get(w.code)!) && readable(s, words.get(w.code)!));
    const kept = w.more!.filter((m) => can.some((s) => s.ja === m.ja));
    return [...kept, ...can.filter((s) => !kept.some((m) => m.ja === s.ja)).map(({ ja, en }) => ({ ja, en }))].slice(0, w.more!.length);
  };
  const out = {
    ...content,
    words: content.words.map((w) => ({ ...w, lesson: NEW_LESSONS[words.get(w.code)!], ...(w.more ? { more: moreOf(w) } : {}) })),
    grammar: content.grammar.map((g) => ({ ...g, lesson: NEW_LESSONS[points.get(g.code)!] })),
  };
  return { content: out, n };
}
