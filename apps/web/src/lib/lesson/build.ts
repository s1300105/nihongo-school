/**
 * The exercises every lesson is made of (place lessons, the memory review, quizzes), and the seeded random helpers
 * their builders share: the same seed gives the same lesson, so the page and the tests agree.
 */
import type { Voice } from "@/lib/speech";
import { plain } from "./tiles";

export type Phrase = {
  position: number;
  expression: string;
  reading: string;
  meaning: string;
  exampleJa: string; // "" when no example can be read yet (a new word met before what its example uses)
  exampleEn: string;
  picture?: string;
  polite?: string; // a verb's polite form (買います for 買う): a verb is shown in its dictionary form, so the card says it
  mark?: string; // the word as it stands in the example sentence: shown in the sentence, highlighted (place lessons)
  code?: string; // the syllabus word (place lessons)
};
export type Line = { name: string; side: "a" | "b"; ja: string; en: string };
export type Tip = {
  pattern: string;
  explanation: string;
  examples: { ja: string; en: string }[];
  // The full explanation, when the grammar point has one.
  detail?: { form: string[]; points: string[]; examples: { ja: string; en: string; note?: string }[]; mistakes: { wrong: string; right: string; why: string }[] };
};

/** Words written in kanji → how each is read: alone, 開く does not tell あく from ひらく. */
export type Readings = Record<string, string>;
export function readingsOf(words: readonly { label: string; reading?: string }[]): { readings?: Readings } {
  const read = words.filter((w) => /[一-鿿々]/.test(w.label) && w.reading && w.reading !== w.label).map((w) => [w.label, w.reading!] as const);
  return read.length ? { readings: Object.fromEntries(read) } : {};
}

/** A line to reply to (docs/教材の構成.md, 3.8): who says it, where you are, what to answer (`hint`), what was said before
 * it (empty for the first line), whether the talk goes on in the next question, and the line that ends it. */
export type Cue = { name: string; ja: string; en: string; scene?: string; hint: string; before: { name: string; ja: string }[]; goesOn?: boolean; end?: { ja: string; en: string } };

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
      spoken?: string; // what the browser reads when `say` (or `sayAfter`) is a recording name with no recording (a word's reading)
      sayAfter?: string;
      picture?: string;
      mark?: string; // the piece of a Japanese prompt to highlight (the word asked about)
      options: string[];
      optionsJa: boolean;
      answer: number;
      correct?: string; // the answer line when it should say more than the option
      readings?: Readings; // how the words shown on their own are read, for their furigana
      asksReading?: true; // the question is how to read `mark`: no furigana on it until answered
      note?: string; // a line shown once answered, right or wrong (which reading is on'yomi, which kun'yomi)
    }
  | { kind: "listen"; say: string; options: string[]; answer: number; meaning: string }
  | { kind: "match"; pairs: { ja: string; en: string; code?: string; reading?: string }[] } // code: the syllabus word (none for kana)
  // With `say`, the sentence is heard, not read: the English shows only once answered.
  | { kind: "build"; en: string; tiles: string[]; answer: string; accepted: string[]; say?: string; cue?: Cue }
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
  | { kind: "memory"; pairs: { ja: string; en: string; picture?: string; code?: string; reading?: string }[] }
  // Hear a scene without reading it, then answer a question about it; the text shows once answered.
  | { kind: "comprehend"; lines: Line[]; question: string; options: string[]; answer: number }
  // Say a run of words or sentences aloud, one after another; the browser's speech recognition hears each.
  // `answers` are ways each may come back written. Right when at least half are said well enough.
  | { kind: "say"; unit: "word" | "sentence"; items: { text: string; en: string; answers: string[]; picture?: string }[] }
  // An English word alone, its Japanese said aloud from memory, one word after another (lib/lesson/recall.ts): `answers`
  // are the ways that count, `near` other words that sound nearly like it. Right when at least half are said.
  | { kind: "recall"; items: { text: string; reading: string; en: string; answers: string[]; near: string[] }[] }
  // "Which one is りんご?": four pictures (image paths), each with its meaning for the answer line.
  // `prompt` may be a sentence, with `mark` the word to find a picture for.
  | { kind: "picture"; prompt: string; say: string; options: string[]; meanings: string[]; answer: number; mark?: string; readings?: Readings }
  // Kappa's homework: a sentence Kappa hands in, sure it is perfect. Kappa's sentence is `parts` with one mistake,
  // `parts[wrong]` (it should be `fix`, "" when it should go). Pick the right sentence: each of `options` is Kappa's
  // sentence with its wrong part put as `piece` (one is `fix`; `asIs` keeps Kappa's own); `answer` is the right one.
  // With `grade`, the student first marks the handed-in sentence right or wrong: Kappa hands in the right sentence
  // when `grade.handedRight` (then "right" is the answer), else his own, and after "wrong" picks among the options
  // that change it. `right` is the corrected sentence, `en` what Kappa wanted to say, `why` why, shown after checking.
  | {
      kind: "fix";
      parts: { text: string; tile: boolean }[];
      wrong: number;
      fix: string;
      options: { piece: string; asIs?: boolean }[];
      answer: number;
      grade?: { handedRight: boolean };
      right: string;
      en: string;
      say: string;
      why: string;
    }
  // A page of Kappa's notebook to correct (lib/lesson/notebook.ts): his translation of the teacher's English
  // (`source`), or an essay of a few sentences. Kappa's text is `lines`, each in `parts`; a line keeps its `mistake`
  // when Kappa made one there (`parts[wrong]` should be `fix`, "" when it should go), and nobody says how many there
  // are (none at all now and then). The student marks the pieces that are wrong, then picks each one's correction of
  // `options` (`fix` and another wrong one). Right: every mistake marked, nothing else, and every correction right.
  | {
      kind: "mark";
      page: "translate" | "essay";
      title: string;
      source?: string;
      lines: {
        parts: { text: string; tile: boolean }[];
        right: string;
        en: string;
        mistake?: { wrong: number; fix: string; options: string[]; why: string };
      }[];
      say: string;
    };

export const GRADED = new Set<Exercise["kind"]>(["choice", "listen", "match", "build", "picture", "fill", "type", "spot", "truefalse", "memory", "comprehend", "say", "recall", "fix", "mark"]);
export const isGraded = (e: Exercise) => GRADED.has(e.kind);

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

/** The sentences a build takes: all the ways to say its English; but heard, only the one that was said (review of #582). */
export const buildAccepts = (x: Extract<Exercise, { kind: "build" }>): readonly string[] => (x.say ? [x.answer] : x.accepted);

/** A right tile answer as it is written: the way of saying it that the student chose. */
export const buildSaid = (x: Extract<Exercise, { kind: "build" }>, chosen: readonly string[]): string | undefined => buildAccepts(x).find((a) => buildIsRight(chosen, [a]));

/** The talk before a reply, with what the student said in it where that was right (else the sentence it asked for). */
export function talkBefore(cue: Cue, earlier: readonly { x: Exercise | undefined; given: unknown }[]): Cue["before"] {
  let turn = 0;
  return cue.before.map((l) => {
    if (l.name !== "You") return l;
    const { x, given } = earlier[turn++] ?? {};
    const said = x?.kind === "build" && x.answer === l.ja && Array.isArray(given) ? buildSaid(x, given.map(String)) : undefined;
    return said ? { ...l, ja: said } : l;
  });
}

/** Is this tile answer right? Compared without spaces and punctuation, against every accepted sentence. */
export function buildIsRight(chosen: readonly string[], accepted: readonly string[]): boolean {
  const said = plain(chosen.join(""));
  return said !== "" && accepted.some((a) => plain(a) === said);
}

