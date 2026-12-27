/**
 * What counts as having read a word or a sentence aloud (SayView), and whether only the start of an answer was heard: the
 * recognizer stops at the first pause, so a student still speaking may be cut short. Pure.
 */
import { HAS_KANJI, rubyOf } from "@/lib/furigana";
import { bySound, closeness, numbersAsDigits, SAY_CLOSE, saidLine, unsaidEnd, withNumbersRead } from "./kana";
import { saidWord } from "./recall";
import { respell } from "./respell";

const read = (s: string) => rubyOf(s).map((p) => p.ruby ?? p.text).join("");
// (in kana where it can be read: in kanji 猫が好きです is one letter off 魚が好きです)
const withReading = (xs: readonly string[]) => [...new Set(xs.flatMap((x) => (HAS_KANJI.test(read(x)) ? [x, read(x)] : [read(x)])))];
const withSpelling = (heard: readonly string[], answers: readonly string[]) => [...new Set(heard.flatMap((h) => [h, respell(h, answers)]))];

/** Whether the text on the screen was said: a word nearly to the sound, a sentence to its end with its numbers. */
export function saidAloud(heard: readonly string[], answers: readonly string[], unit: "word" | "sentence"): boolean {
  if (unit === "word") return saidWord(heard, { answers: [...answers], near: [] });
  const written = [...new Set(answers.flatMap((a) => [a, read(a)]))];
  // (and as the answer writes it: 醤油はどこですか for しょうゆはどこですか)
  return withSpelling(heard, answers).some((h) => {
    const said = withReading([h]);
    // near in sound, and (as written, where 三つ tells that things are counted) with the same numbers
    return saidLine(said, said.length > 1 ? written : answers.map(read), []) && saidLine(said, written, []);
  });
}

/** Whether what was heard is the start of an answer and no whole one: the rest was still to come. */
export function saidStart(heard: readonly string[], answers: readonly string[]): boolean {
  const forms = (xs: readonly string[]) => [...new Set(withReading(xs).flatMap((x) => [...withNumbersRead(x), numbersAsDigits(x)]).map(bySound))].filter((x) => x.length >= 2);
  const pairs = forms(withSpelling(heard, answers)).flatMap((h) => forms(answers).map((a) => ({ h, a, ...unsaidEnd(h, a) })));
  if (pairs.some((p) => !p.cut && closeness(p.h, p.a) >= SAY_CLOSE)) return false;
  return pairs.some((p) => p.cut && closeness(p.h, p.a.slice(0, p.at)) >= SAY_CLOSE);
}
