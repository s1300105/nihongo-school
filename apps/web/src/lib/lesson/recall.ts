/**
 * Say it from the English (docs/教材の構成.md): an English word alone, no Japanese and no choices, answered aloud. Which
 * words can be asked so, what counts as having said one, and the run of them a lesson asks. Pure.
 */
import type { BuiltWord } from "@/lib/syllabus/content";
import { wordForms } from "@/lib/glossary";
import { rubyOf } from "@/lib/furigana";
import type { Exercise } from "./build";
import { bySound, closeness, numbersAsDigits, withNumbersRead } from "./kana";
import { respell } from "./respell";

export type RecallItem = Extract<Exercise, { kind: "recall" }>["items"][number];

/** Words asked in one run, and the fewest worth asking. */
export const RECALL_EACH = 5;
export const RECALL_MIN = 3;

/** Kinds of word whose English alone tells what to say. Not これ, はい, でも, この or a greeting: "that", "please" or "but"
 * each stand for several words, and only the scene tells which. */
const ASKED = new Set(["noun", "verb", "i-adjective", "na-adjective", "adverb", "numeric"]);
export const canRecall = (w: BuiltWord) =>
  w.tier === "use" && ASKED.has(w.pos ?? "") && !/[〜A-Za-z0-9０-９]/.test(w.label) && !!w.meaning.trim() && !/[ぁ-ヿ一-鿿]/.test(w.meaning);

/** The meanings a word is given, what is in brackets kept, as the student reads it too: "to take (a photo)" is not
 * "to take", nor "cold (to the touch)" "cold". */
const senses = (m: string) =>
  m
    .toLowerCase()
    .split(/[;,/](?![^(]*\))/)
    .map((x) => x.trim().replace(/^(a|an|the) /, "").replace(/[.!?…]+$/, ""))
    .filter(Boolean);

/** The ways to say a word: as written and as read, a verb in its polite form too, 勉強 ("to study") with する. */
function saying(w: BuiltWord): string[] {
  const out = [w.label, w.reading || w.label];
  const polite = (e: { label: string; reading?: string }) => wordForms({ ...e, pos: w.pos, group: w.group }).find(([k]) => k === "Polite")?.[1];
  if (w.pos === "verb") out.push(...[polite({ label: w.label, reading: w.reading }), polite({ label: w.reading, reading: w.reading })].filter((x): x is string => !!x));
  if (w.pos === "noun" && /^to /i.test(w.meaning)) out.push(...out.flatMap((x) => [`${x}する`, `${x}します`]));
  return [...new Set(out)];
}

/** What a word means and the ways to say it, with how each sounds: worked out once for each word, since every word a
 * lesson asks is compared with every word known. */
function waysOf(w: BuiltWord) {
  let ways = waysOfWord.get(w);
  if (!ways) {
    const said = saying(w).map((text) => ({ text, sound: bySound(text), stem: stem(bySound(text)) }));
    waysOfWord.set(w, (ways = { senses: senses(w.meaning), said }));
  }
  return ways;
}
const waysOfWord = new WeakMap<BuiltWord, { senses: string[]; said: { text: string; sound: string; stem: string }[] }>();

/** A word as it is asked. Known words with a meaning in common are right too (青 and 青い are both "blue"); the other
 * known words that sound nearly like it are named, so that one of them said is not taken for it (おばさん, おばあさん). */
export function recallItem(w: BuiltWord, known: readonly BuiltWord[]): RecallItem {
  const mine = waysOf(w).senses;
  const others = known.filter((k) => k.code !== w.code && !k.label.includes("〜"));
  const same = others.filter((k) => waysOf(k).senses.some((x) => mine.includes(x)));
  const answers = [...new Set([w, ...same].flatMap(saying))];
  const sounds = new Set(answers.map(bySound));
  const stems = [...new Set([...sounds].map(stem))];
  const near = others
    .filter((k) => !same.includes(k))
    .flatMap((k) => waysOf(k).said)
    .filter((x) => !sounds.has(x.sound) && stems.some((s) => closeness(x.stem, s) >= CLOSE))
    .map((x) => x.text);
  return { text: w.label, reading: w.reading || w.label, en: w.meaning, answers, near: [...new Set(near)] };
}

/** The run of a lesson: the first words of `words` that can be asked, each English once; null when there are too few. */
export function recallRun(words: readonly BuiltWord[], known: readonly BuiltWord[]): { x: Exercise; codes: string[] } | null {
  const picked: BuiltWord[] = [];
  for (const w of words) {
    if (picked.length === RECALL_EACH) break;
    if (canRecall(w) && !picked.some((p) => p.code === w.code || senses(p.meaning).some((s) => senses(w.meaning).includes(s)))) picked.push(w);
  }
  return picked.length < RECALL_MIN ? null : { x: { kind: "recall", items: picked.map((w) => recallItem(w, known)) }, codes: picked.map((w) => w.code) };
}

// One sound off in a word of three to five, or two in a word of six, is how it was heard, not another word (the user,
// 2026-12-26: a little stricter than before). In a word of two it is another word: いす for いぬ.
const CLOSE = 0.65;
// (the ending every verb shares says nothing of which verb it is: かいます, あいます)
const stem = (s: string) => s.replace(/(します|する|ます)$/, "") || s;
const nearly = (a: string, b: string) => closeness(stem(a), stem(b)) >= CLOSE;
const read = (s: string) => rubyOf(s).map((p) => p.ruby ?? p.text).join("");
/** What people say around a word: ええと、店です。 */
const bare = (s: string) => s.replace(/^(えーっと|えーと|えっと|ええと|うーんと?|あのー)[\s、]*/, "").replace(/(です|だ)?[ねよか]?[。.！!？?]*$/, "");

/**
 * Whether the word was said. `heard` is the recognizer's candidates. Lenient, but stricter than for a sentence read aloud
 * (saidRight): nothing is on the screen to read, so another word (いす for いぬ) must not pass. A word heard in kana,
 * in other kanji of the same sound that the content reads, or with its number in digits is the same word, and so is one
 * heard inside a longer phrase. So is one heard in kanji the content does not have (面白い for おもしろい: respell.ts).
 */
export function saidWord(heard: readonly string[], item: Pick<RecallItem, "answers" | "near">): boolean {
  const sounds = (h: string) => [h, bare(h)].flatMap((x) => [...withNumbersRead(x), read(x), numbersAsDigits(x)].map(bySound)).filter(Boolean);
  const right = new Set(item.answers.flatMap((a) => [bySound(a), bySound(numbersAsDigits(a))]));
  const near = new Set(item.near.flatMap((a) => [bySound(a), bySound(numbersAsDigits(a))]));
  const said = heard.map((h) => sounds(respell(h, [...item.answers, ...item.near])));
  if (said.some((g) => g.some((h) => right.has(h)))) return true;
  // (compared in kana only: one kanji off is another word)
  const kana = [...right].filter((r) => /^[ぁ-ゖ]+$/.test(r));
  const whole = [...right].filter((r) => r.length >= (/[一-鿿]/.test(r) ? 2 : 3));
  return said.some((g) => !g.some((h) => near.has(h)) && g.some((h) => kana.some((r) => nearly(h, r)) || whole.some((r) => h.includes(r))));
}
