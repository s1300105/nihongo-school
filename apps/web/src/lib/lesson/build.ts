/**
 * Turns a set into the exercises of one lesson part. Pure and seeded: the same set, part and seed give the
 * same lesson, so the page and the tests agree.
 *
 * Part 1 teaches phrases 1–4, part 2 phrases 5–8, part 3 the story (the dialogue) and its sentences.
 * A first play introduces each new phrase before asking about it; a replay asks only.
 */
import type { Voice } from "@/lib/speech";
import { plain } from "./tiles";

export type Phrase = {
  position: number;
  expression: string;
  reading: string;
  meaning: string;
  exampleJa: string;
  exampleEn: string;
  picture?: string;
  polite?: string; // a verb's polite form (買います for 買う): a verb is shown in its dictionary form, so the card says it
  mark?: string; // the word as it stands in the example sentence: shown in the sentence, highlighted (place lessons)
};
export type Line = { name: string; side: "a" | "b"; ja: string; en: string };
/** A sentence to build, with its tiles (from the server's tokenizer) and other accepted answers. */
export type Sentence = { en: string; ja: string; tiles: string[]; accepted: string[]; position: number | null };
export type Tip = {
  pattern: string;
  explanation: string;
  examples: { ja: string; en: string }[];
  // The full explanation, when the grammar point has one.
  detail?: { form: string[]; points: string[]; examples: { ja: string; en: string; note?: string }[]; mistakes: { wrong: string; right: string; why: string }[] };
};
export type LessonSource = { phrases: Phrase[]; lines: Line[]; sentences: Sentence[]; tip: Tip | null };

export type Exercise =
  | { kind: "intro"; phrase: Phrase }
  // A new kana letter (or a rule: ゛, small ゃ…): the letter, its romaji, a note and example words.
  | { kind: "kana"; char: string; romaji: string; rule: boolean; note?: string; examples: { kana: string; en: string; romaji: string }[] }
  | { kind: "story"; lines: Line[] }
  | { kind: "tip"; tip: Tip }
  // `say` is read out at the start (in `voice`); `sayAfter` only once answered (when hearing it would give it away).
  // `picture` shows a picture in place of (or beside) the prompt.
  | {
      kind: "choice";
      label: string;
      prompt: string;
      promptJa: boolean;
      say?: string;
      voice?: Voice;
      spoken?: string; // what the browser reads when `say` is a recording name with no recording (a word's reading)
      sayAfter?: string;
      picture?: string;
      mark?: string; // the piece of a Japanese prompt to highlight (the word asked about)
      options: string[];
      optionsJa: boolean;
      answer: number;
      correct?: string; // the answer line when it should say more than the option
    }
  | { kind: "listen"; say: string; options: string[]; answer: number; meaning: string }
  | { kind: "match"; pairs: { ja: string; en: string }[] }
  // With `say`, the sentence is heard, not read: the English shows only once answered.
  | { kind: "build"; en: string; tiles: string[]; answer: string; accepted: string[]; say?: string }
  // A sentence with one piece missing (a particle or a word): pick it. The English says what it means.
  | { kind: "fill"; before: string; after: string; en: string; options: string[]; answer: number; say: string; picture?: string }
  // Type the Japanese for a meaning (or a picture); romaji turns into kana. `answers` are the ways to write it.
  // With `listen`, the word is heard instead of read (dictation): type what you hear.
  // With `before` and `after`, the word is the gap in a sentence (`prompt` is then the sentence's English).
  | { kind: "type"; prompt: string; picture?: string; answers: string[]; show: string; say: string; listen?: boolean; before?: string; after?: string }
  // A sentence with one wrong particle: tap the piece that is wrong. `parts` are the sentence in pieces (tiles can
  // be tapped, the rest is punctuation); `wrong` is the index of the wrong one.
  | { kind: "spot"; parts: { text: string; tile: boolean }[]; wrong: number; right: string; en: string; say: string }
  // A picture and a sentence about it: true or not?
  | { kind: "truefalse"; picture: string; statement: string; answer: boolean; correct: string; say: string; mark?: string }
  // Turn cards two at a time to find the pairs (Japanese and its meaning, with the picture when there is one).
  | { kind: "memory"; pairs: { ja: string; en: string; picture?: string }[] }
  // Hear a scene without reading it, then answer a question about it; the text shows once answered.
  | { kind: "comprehend"; lines: Line[]; question: string; options: string[]; answer: number }
  // Say a run of words or sentences aloud, one after another; the browser's speech recognition hears each.
  // `answers` are ways each may come back written. Right when at least half are said well enough.
  | { kind: "say"; unit: "word" | "sentence"; items: { text: string; en: string; answers: string[]; picture?: string }[] }
  // "Which one is りんご?": four pictures (image paths), each with its meaning for the answer line.
  // `prompt` may be a sentence, with `mark` the word to find a picture for.
  | { kind: "picture"; prompt: string; say: string; options: string[]; meanings: string[]; answer: number; mark?: string }
  // Kappa's homework: a sentence of Kappa's diary with one mistake. Tap the wrong piece (`parts[wrong]`), then pick
  // what it should be (`options[answer]`); right only when both are right. `right` is the corrected sentence, `en`
  // what Kappa wanted to say, `why` the explanation shown after checking.
  | {
      kind: "fix";
      parts: { text: string; tile: boolean }[];
      wrong: number;
      options: string[];
      answer: number;
      right: string;
      en: string;
      say: string;
      why: string;
      errorType: "particle" | "word" | "form";
    };

export const GRADED = new Set<Exercise["kind"]>(["choice", "listen", "match", "build", "picture", "fill", "type", "spot", "truefalse", "memory", "comprehend", "say", "fix"]);
export const isGraded = (e: Exercise) => GRADED.has(e.kind);

export const PARTS = [1, 2, 3] as const;
export type Part = (typeof PARTS)[number];
export const PART_LABEL: Record<Part, string> = { 1: "New phrases", 2: "More phrases", 3: "The story" };

/** A small seeded random generator (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The right answer among up to three others from `pool` (distinct, never equal to the answer). */
function withDistractors(answer: string, pool: readonly string[], rand: () => number, n = 3) {
  const others = shuffle(
    [...new Set(pool.filter((p) => plain(p) !== plain(answer)))],
    rand,
  ).slice(0, n);
  const options = shuffle([answer, ...others], rand);
  return { options, answer: options.indexOf(answer) };
}

const phrasesOf = (src: LessonSource, part: Part) =>
  part === 3 ? src.phrases : src.phrases.filter((p) => p.position > (part - 1) * 4 && p.position <= part * 4);

function meaningQuestion(p: Phrase, src: LessonSource, rand: () => number): Exercise {
  const { options, answer } = withDistractors(p.meaning, src.phrases.map((x) => x.meaning), rand);
  return { kind: "choice", label: "What does this mean?", prompt: p.expression, promptJa: true, say: p.expression, options, optionsJa: false, answer };
}

function phraseQuestion(p: Phrase, src: LessonSource, rand: () => number): Exercise {
  const { options, answer } = withDistractors(p.expression, src.phrases.map((x) => x.expression), rand);
  return { kind: "choice", label: "How do you say this?", prompt: p.meaning, promptJa: false, options, optionsJa: true, answer };
}

function listenQuestion(p: Phrase, src: LessonSource, rand: () => number): Exercise {
  const { options, answer } = withDistractors(p.expression, src.phrases.map((x) => x.expression), rand);
  return { kind: "listen", say: p.expression, options, answer, meaning: p.meaning };
}

function buildQuestion(s: Sentence, src: LessonSource, rand: () => number): Exercise {
  // Two or three extra tiles from other sentences make it a real choice.
  const own = new Set(s.tiles.map(plain));
  const spare = shuffle(
    [...new Set(src.sentences.filter((o) => o !== s).flatMap((o) => o.tiles))].filter((t) => !own.has(plain(t))),
    rand,
  ).slice(0, Math.min(3, Math.max(2, Math.ceil(s.tiles.length / 2))));
  return { kind: "build", en: s.en, tiles: shuffle([...s.tiles, ...spare], rand), answer: s.ja, accepted: [s.ja, ...s.accepted] };
}

function lineQuestion(l: Line, src: LessonSource, rand: () => number): Exercise {
  const { options, answer } = withDistractors(l.en, src.lines.map((x) => x.en), rand);
  return { kind: "choice", label: `What does ${l.name} say?`, prompt: l.ja, promptJa: true, say: l.ja, options, optionsJa: false, answer };
}

/** The exercises of one part. */
export function buildLesson(src: LessonSource, part: Part, opts: { firstTime: boolean; seed: number }): Exercise[] {
  const rand = rng(opts.seed * 31 + part);
  const out: Exercise[] = [];
  const mine = phrasesOf(src, part);
  if (part !== 3) {
    // Teach two, ask about them, teach two more, ask; then a match, something to hear and a sentence.
    mine.forEach((p, i) => {
      if (opts.firstTime) out.push({ kind: "intro", phrase: p });
      out.push(i % 2 === 0 ? meaningQuestion(p, src, rand) : phraseQuestion(p, src, rand));
    });
    if (mine.length >= 2) out.push({ kind: "match", pairs: shuffle(mine, rand).map((p) => ({ ja: p.expression, en: p.meaning })) });
    const heard = shuffle(mine, rand)[0];
    if (heard) out.push(listenQuestion(heard, src, rand));
    const sentences = src.sentences.filter((s) => s.position != null && mine.some((p) => p.position === s.position));
    for (const s of shuffle(sentences, rand).slice(0, 2)) out.push(buildQuestion(s, src, rand));
    if (!opts.firstTime) {
      // Replays mix in the other way round, so each phrase is asked both ways over time.
      for (const p of shuffle(mine, rand).slice(0, 2)) out.splice(1 + Math.floor(rand() * out.length), 0, phraseQuestion(p, src, rand));
    }
    return out;
  }
  // Part 3: the story, then questions on its lines and sentences across the whole set.
  if (src.lines.length) out.push({ kind: "story", lines: src.lines });
  for (const l of shuffle(src.lines.filter((x) => x.ja.length <= 40), rand).slice(0, 2)) out.push(lineQuestion(l, src, rand));
  if (src.tip && opts.firstTime) out.push({ kind: "tip", tip: src.tip });
  for (const s of shuffle(src.sentences, rand).slice(0, 3)) out.push(buildQuestion(s, src, rand));
  const mixed = shuffle(src.phrases, rand);
  if (mixed[0]) out.push(phraseQuestion(mixed[0], src, rand));
  if (mixed[1]) out.push(listenQuestion(mixed[1], src, rand));
  if (mixed.length >= 4) out.push({ kind: "match", pairs: mixed.slice(2, 6).map((p) => ({ ja: p.expression, en: p.meaning })) });
  return out;
}

/** Is this tile answer right? Compared without spaces and punctuation, against every accepted sentence. */
export function buildIsRight(chosen: readonly string[], accepted: readonly string[]): boolean {
  const said = plain(chosen.join(""));
  return said !== "" && accepted.some((a) => plain(a) === said);
}

/** XP shown before the server confirms it (the server decides): 10, +5 without a slip. */
export const lessonXp = (correct: number, total: number) => 10 + (total > 0 && correct === total ? 5 : 0);
