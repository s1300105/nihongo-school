/**
 * How a Japanese text sounds, to tell whether two of them can be told apart by ear: 橋・箸, 誰・だれ, を・お cannot.
 */
import { readingAt } from "@/lib/furigana";
import { once } from "./near";

// Letters that are said the same as another one.
const SAID: Record<string, string> = { を: "お", ぢ: "じ", づ: "ず" };

/** The text (or the piece of it from `from` to `to`, read as it is there) in hiragana, letters of the same sound made one. */
export function soundOf(text: string, from = 0, to = text.length): string {
  return from === 0 && to === text.length ? soundOfAll(text) : work(text, from, to);
}
const work = (text: string, from: number, to: number) =>
  readingAt(text, from, to)
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[をぢづ]/g, (c) => SAID[c])
    .replace(/[\s。、，．！？!?「」『』・]/g, "");
// (each lesson compares the same few thousand sentences many times)
const soundOfAll = once((text) => work(text, 0, text.length));
