/**
 * Writes what speech recognition heard as the answers write it. The recognizer picks the spelling, so a word said right
 * may come back in kanji the content does not use (面白い for おもしろい, 醤油 for しょうゆ) or as another word of the same sound
 * (景観 for 警官), and was then marked wrong. Only words of the same sound are changed, so another word still does not
 * pass. The spellings are in said-words.json (scripts/said-words.ts). Pure.
 */
import { HAS_KANJI, rubyOf, rubySlice } from "@/lib/furigana";
import WORDS from "./said-words.json";

const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

// The kana a verb or an adjective ends in as a dictionary writes it → what may stand there in its other forms.
const ENDS: Record<string, string> = {
  う: "わいうえおっ", く: "かきくけこいっ", ぐ: "がぎぐげごい", す: "さしすせそ", つ: "たちつてとっ", ぬ: "なにぬねのん", ぶ: "ばびぶべぼん", む: "まみむめもん", る: "らりるれろっ",
  い: "いくかさそ",
};
/** る after one of these may drop whole: 食べる, 食べます. */
const DROPS_RU = /[いきしちにひみりぎじびえけせてねへめれげぜでべ]る$/;

/** A word with its other forms, as far as the first kana that changes. */
function forms(word: string, reading: string): [string, string][] {
  const end = ENDS[word.at(-1)!];
  if (!end || word.at(-1) !== reading.at(-1)) return [[word, reading]];
  const [w, r] = [word.slice(0, -1), reading.slice(0, -1)];
  const more = DROPS_RU.test(reading) ? [..."またてなよ"] : [];
  return [...new Set([...end, ...more])].map((e) => [w + e, r + e]);
}

let table: { readings: Map<string, Set<string>>; longest: number } | null = null;
function spellings() {
  if (table) return table;
  const readings = new Map<string, Set<string>>();
  for (const [word, all] of Object.entries(WORDS))
    for (const reading of all.split("|")) for (const [w, r] of forms(word, reading)) readings.set(w, (readings.get(w) ?? new Set()).add(toHira(r)));
  return (table = { readings, longest: Math.max(...[...readings.keys()].map((w) => w.length)) });
}

/** How an answer writes what is read `reading` in it; null when it has no such sounds, or they are only part of a kanji's. */
function writtenIn(answer: string, reading: string): string | null {
  const cells = rubyOf(answer).flatMap((p) => (p.ruby ? [{ text: p.text, sound: toHira(p.ruby) }] : [...p.text].map((c) => ({ text: c, sound: toHira(c) }))));
  for (let i = 0; i < cells.length; i++) {
    let sound = "";
    for (let j = i; j < cells.length && sound.length < reading.length; j++) {
      sound += cells[j].sound;
      if (sound === reading) return cells.slice(i, j + 1).map((c) => c.text).join("");
    }
  }
  return null;
}

/** How the content reads this stretch of a text, by the words around it; null when it cannot. */
function readAt(text: string, from: number, to: number): string | null {
  const read = rubySlice(text, from, to).map((p) => p.ruby ?? p.text).join("");
  return HAS_KANJI.test(read) ? null : toHira(read);
}

/** What was heard, each word of the same sound as one of the answers' written as they write it. A word that stands in an
 * answer, or in a wrong answer of the question (`wrong`), is left as it is. */
export function respell(heard: string, answers: readonly string[], wrong: readonly string[] = []): string {
  if (!HAS_KANJI.test(heard)) return heard;
  const { readings, longest } = spellings();
  const asIs = [...answers, ...wrong];
  let out = "";
  next: for (let i = 0; i < heard.length; ) {
    for (let n = Math.min(longest, heard.length - i); n > 0; n--) {
      const word = heard.slice(i, i + n);
      const sounds = readings.get(word);
      if (!sounds) continue;
      // (one kanji beside another is a piece of a longer word: 日 of 日曜日)
      if (n === 1 && (HAS_KANJI.test(heard[i - 1] ?? "") || HAS_KANJI.test(heard[i + 1] ?? ""))) continue;
      if (asIs.some((a) => a.includes(word))) {
        out += word;
        i += n;
        continue next;
      }
      const inPlace = n === 1 ? readAt(heard, i, i + n) : null;
      for (const s of sounds)
        for (const a of answers) {
          // (会 of 会います is あ there, whatever 会 is alone)
          if (inPlace !== null && inPlace !== s) continue;
          const as = writtenIn(a, s);
          if (as === null) continue;
          out += as;
          i += n;
          continue next;
        }
    }
    out += heard[i++];
  }
  return out;
}

/** The candidates as heard, and as the answers write them where that is not the same. */
export function respelled(heard: readonly string[], answers: readonly string[], wrong: readonly string[] = []): string[] | null {
  const as = heard.map((h) => respell(h, answers, wrong));
  return as.some((h, i) => h !== heard[i]) ? as : null;
}
