/**
 * What a lesson reads aloud that is not in the content as written: the answers it makes up. "Tap what you hear" and
 * "How do you say this?" put another word into a sentence (りんごはどれですか。これですか。), and "How do you read the
 * highlighted word?" offers readings on their own. An answer is read when it is tapped, so each needs a recording,
 * or the student hears the device's own voice instead of the one the rest is read in (2026-12-23).
 */
import type { BuiltPlace, BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { KANA_LETTER, type SpeechLine, wordSpeechText } from "@/lib/speech";
import { rng } from "./build";
import { KANJI, makeKit } from "./kit";

const DIGITS: Record<string, string> = { ゼロ: "ゼロ", 零: "れい", 一: "いち", 二: "に", 三: "さん", 四: "よん", 五: "ご", 六: "ろく", 七: "なな", 八: "はち", 九: "きゅう", 十: "じゅう" };
const HOURS: Record<string, string> = { 四: "よ", 七: "しち", 九: "く" };
/** What the voice misreads in the content's own sentences (content/syllabus/<rank>/speech-fixes.json, by sentence): a
 * made-up sentence with the same word is misread the same way, and there is no list of those to fix one by one. */
const MISREAD: [RegExp, string | ((...m: string[]) => string)][] = [
  [/何時/g, "なんじ"],
  [/何分/g, "なんぷん"],
  [/何人/g, "なんにん"],
  [/何番/g, "なんばん"],
  [/何語/g, "なにご"],
  [/(?<![一-鿿])辛/g, "から"],
  [/昨夜/g, "ゆうべ"],
  [/(?<=[このあそど]の)方(?=[はがもをにの])/g, "かた"],
  [/(?<![一-鿿])角(?![一-鿿])/g, "かど"],
  [/町/g, "まち"],
  [/(十?)([四七九])時/g, (_, ten, n) => `${ten ? "じゅう" : ""}${HOURS[n]}じ`],
  [/([二三四五]?)十分(?=です|ですね|ですか|ぐらい|ごろ|かかり)/g, (_, n) => `${n ? DIGITS[n] : ""}じゅっぷん`],
  [/(?<![一-鿿])十歳/g, "じゅっさい"],
  [/(?<![一-鿿])九歳/g, "きゅうさい"],
  [/一月(?=かか)/g, "ひとつき"],
];
/** How a made-up sentence is read, where the voice would misread it. */
export function sayMadeUp(ja: string): string {
  let say = ja.replace(/開き(?=ま)/g, /祭り|の会|会を|パーティー/.test(ja) ? "ひらき" : "あき");
  for (const [from, to] of MISREAD) say = say.replace(from, to as string);
  // a telephone number, digit by digit
  return /番号は/.test(ja) ? say.replace(/(?:[一二三四五六七八九零]|ゼロ)(?=、|で)/g, (d) => DIGITS[d]) : say;
}

/** The recordings the made-up answers of these places (all of one rank) can need. A student has met some of the words
 * and sentences; with all of them, every answer that could be made is here, and some that never come up. */
export function madeUpLines(places: readonly BuiltPlace[]): SpeechLine[] {
  const words = new Map<string, BuiltWord>();
  const sentences = new Map<string, BuiltSentence>();
  for (const p of places) {
    for (const w of p.words) if (!words.has(w.code)) words.set(w.code, w);
    for (const s of p.sentences) if (!sentences.has(s.ja)) sentences.set(s.ja, s);
  }
  const kit = makeKit({
    rand: rng(1),
    known: [...words.values()],
    wordByCode: words,
    isCore: () => true,
    particles: new Set(),
    sentences: [...sentences.values()],
    gated: false,
    koreKnown: true,
  });
  const texts = new Set(kit.everySwapped());
  const readings = new Set<string>();
  for (const w of words.values()) {
    if (!KANJI.test(w.label) || !w.reading || w.reading === w.label) continue;
    readings.add(w.reading);
    for (const t of w.kanjiReading?.traps ?? []) readings.add(t.reading);
  }
  return [
    ...[...texts, ...[...readings].filter((r) => !KANA_LETTER.test(r))].map((text): SpeechLine => ({ text, voice: "nanami", say: sayMadeUp(text) })),
    ...[...readings].filter((r) => KANA_LETTER.test(r)).map((r): SpeechLine => ({ text: wordSpeechText(r), voice: "nanami", say: r })),
  ];
}
