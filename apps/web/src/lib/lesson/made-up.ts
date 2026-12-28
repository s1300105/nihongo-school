/**
 * What a lesson reads aloud that is not in the content as written: "How do you read the highlighted word?" offers
 * readings on their own. An answer is read when it is tapped, so each needs a recording, or the student hears the
 * device's own voice instead of the one the rest is read in (2026-12-23). (Whole sentences are never made up:
 * otherSentences in kit.ts.)
 */
import type { BuiltPlace } from "@/lib/syllabus/content";
import { KANA_LETTER, type SpeechLine, wordSpeechText } from "@/lib/speech";
import { KANJI } from "./kit";

/** The recordings the readings offered in these places (all of one rank) can need. */
export function madeUpLines(places: readonly BuiltPlace[]): SpeechLine[] {
  const readings = new Set<string>();
  for (const w of places.flatMap((p) => p.words)) {
    if (!KANJI.test(w.label) || !w.reading || w.reading === w.label) continue;
    readings.add(w.reading);
    for (const t of w.kanjiReading?.traps ?? []) readings.add(t.reading);
  }
  return [...readings].map((r): SpeechLine => (KANA_LETTER.test(r) ? { text: wordSpeechText(r), voice: "nanami", say: r } : { text: r, voice: "nanami", say: r }));
}
