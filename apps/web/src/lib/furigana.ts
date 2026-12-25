import WORDS from "./furigana-words.json";

/**
 * Furigana for the lessons' Japanese (docs/ゲームと学び方.md, ふりがな). furigana-words.json holds every kanji word
 * of the content with its reading, and where a word is read two ways, the words around it that tell which
 * (六月|一日 → ろくがつ|ついたち, beside 一日 → いちにち). scripts/furigana.ts writes that file from the content, and a
 * test fails when the content has a kanji the file cannot read, so it is never edited by hand.
 */

/** A piece of a text: as written, with its reading when it is kanji. */
export type RubyPiece = { text: string; ruby?: string };
/** Words → readings, both cut by "|" where a key holds more than one word. */
export type FuriganaWords = Record<string, string>;

export const HAS_KANJI = /[一-鿿々]/;
const KANJI_RUNS = /[一-鿿々]+|[^一-鿿々]+/g;
const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Puts a word's reading over its kanji only: 食べ物・たべもの → 食(た) べ 物(もの). */
export function alignRuby(word: string, reading: string): RubyPiece[] {
  // (a word that is its own reading has none to show: 〜人, which is じん or にん)
  if (!HAS_KANJI.test(word) || word === reading) return [{ text: word }];
  const runs = word.match(KANJI_RUNS)!;
  const fit = new RegExp(`^${runs.map((r) => (HAS_KANJI.test(r) ? "(.+?)" : escape(toHira(r)))).join("")}$`).exec(toHira(reading));
  if (!fit) return [{ text: word, ruby: reading }];
  let k = 1;
  return runs.map((r) => (HAS_KANJI.test(r) ? { text: r, ruby: fit[k++] } : { text: r }));
}

/** A reader of texts with these words: the longest word that stands at each place wins. */
export function rubyReader(words: FuriganaWords): (text: string) => RubyPiece[] {
  const byText = new Map<string, RubyPiece[]>();
  const lengths = new Map<string, number[]>(); // first letter → the lengths of the words that begin with it, longest first
  for (const [key, value] of Object.entries(words)) {
    const readings = value.split("|");
    const word = key.replaceAll("|", "");
    byText.set(word, key.split("|").flatMap((w, i) => alignRuby(w, readings[i])));
    const n = lengths.get(word[0]) ?? [];
    if (!n.includes(word.length)) lengths.set(word[0], [...n, word.length].sort((a, b) => b - a));
  }
  return (text) => {
    const out: RubyPiece[] = [];
    const plain = (t: string) => {
      const last = out.at(-1);
      if (last && !last.ruby) last.text += t;
      else out.push({ text: t });
    };
    for (let i = 0; i < text.length; ) {
      const n = lengths.get(text[i])?.find((l) => byText.has(text.slice(i, i + l)));
      if (!n) {
        plain(text[i++]);
        continue;
      }
      for (const p of byText.get(text.slice(i, i + n))!) {
        if (p.ruby) out.push({ ...p });
        else plain(p.text);
      }
      i += n;
    }
    return out;
  };
}

const RUN = "[一-鿿々ぁ-ヿ]";
/** A word with its reading written beside it: 空く（すく）, 一日 (いちにち), 一人 — ひとり. */
const BESIDE = new RegExp(`(${RUN}*[一-鿿々]${RUN}*)(?=(?:（| ?\\(| — )([ぁ-ヿ]+)(?:[）)]|$))`, "g");

/** Takes the furigana off a word whose reading stands beside it: it says nothing new, and may be the other reading. */
function withoutBeside(text: string, pieces: RubyPiece[]): RubyPiece[] {
  const off: [number, number][] = [];
  for (const m of text.matchAll(BESIDE))
    for (let i = 0; i < m[1].length; i++) {
      const word = m[1].slice(i);
      // (whatever stands before the word does not fit the reading)
      if (/[ぁ-ヿ]/.test(word) && alignRuby(word, m[2]).length === 1) continue;
      off.push([m.index + i, m.index + m[1].length]);
      break;
    }
  return off.length ? hideRuby(pieces, off) : pieces;
}

/** The same pieces, with no furigana on what stands in these stretches of the text. */
export function hideRuby(pieces: readonly RubyPiece[], ranges: readonly (readonly [number, number])[]): RubyPiece[] {
  let at = 0;
  return pieces.map((p) => {
    const from = at;
    at += p.text.length;
    return p.ruby && ranges.some(([a, b]) => a < at && b > from) ? { text: p.text } : p;
  });
}

let reader: ((text: string) => RubyPiece[]) | null = null;
const kept = new Map<string, RubyPiece[]>();

/** A text in pieces, each kanji with its reading. */
export function rubyOf(text: string): readonly RubyPiece[] {
  if (!HAS_KANJI.test(text)) return [{ text }];
  const hit = kept.get(text);
  if (hit) return hit;
  reader ??= rubyReader(WORDS as FuriganaWords);
  if (kept.size > 2000) kept.clear();
  const made = withoutBeside(text, reader(text));
  kept.set(text, made);
  return made;
}

/** A part of a text, read as the whole text reads it (the tile 一日 of 六月一日に… is ついたち). */
export function rubySlice(text: string, from: number, to: number, pieces = rubyOf(text)): RubyPiece[] {
  const out: RubyPiece[] = [];
  let at = 0;
  for (const p of pieces) {
    const start = Math.max(from, at);
    const end = Math.min(to, at + p.text.length);
    if (end > start) {
      const part = p.text.slice(start - at, end - at);
      if (part === p.text || !p.ruby) out.push({ ...p, text: part });
      else out.push(...rubyPart(p.text, p.ruby, start - at, end - at));
    }
    at += p.text.length;
  }
  return out;
}

/** How a text is read, as one string. */
const readingOf = (text: string) => rubyOf(text).map((p) => p.ruby ?? p.text).join("");

/** A part of one word's kanji, as the word reads it where its start tells (人 of 日本人 is じん), else by itself. */
function rubyPart(word: string, ruby: string, from: number, to: number): readonly RubyPiece[] {
  const head = from ? readingOf(word.slice(0, from)) : "";
  const rest = ruby.startsWith(head) ? ruby.slice(head.length) : "";
  if (from && to === word.length && rest) return [{ text: word.slice(from), ruby: rest }];
  return rubyOf(word.slice(from, to));
}

/**
 * Whether the characters from `from` to `to` stand there as a word of their own: 日本 of 日本人 and 時間 of 一時間 do, 車 of
 * 電車 (しゃ, not くるま) does not. A single kanji at the start of a longer word is not trusted (本 of 本当).
 */
export function standsAlone(text: string, from: number, to: number): boolean {
  let at = 0;
  for (const p of rubyOf(text)) {
    const a = Math.max(from - at, 0);
    const b = Math.min(to - at, p.text.length);
    at += p.text.length;
    if (!p.ruby || b <= a || b - a === p.text.length) continue;
    const word = p.text;
    if (a === 0 && b > 1 && p.ruby.startsWith(readingOf(word.slice(0, b)))) continue;
    if ([word.slice(0, a), word.slice(a, b), word.slice(b)].map(readingOf).join("") !== p.ruby) return false;
  }
  return true;
}

/** Where a word first stands in a text as a word of its own (the second 本 of 日本語の本), else where its characters first
 * are; -1 when they are nowhere. */
export function wordAt(text: string, word: string): number {
  for (let i = text.indexOf(word); i >= 0; i = text.indexOf(word, i + 1)) if (standsAlone(text, i, i + word.length)) return i;
  return text.indexOf(word);
}

/** How the stretch of a text from `from` to `to` is read there, in kana (what is written in kana stays as it is). */
export const readingAt = (text: string, from: number, to: number): string =>
  rubySlice(text, from, to)
    .map((p) => p.ruby ?? p.text)
    .join("");
