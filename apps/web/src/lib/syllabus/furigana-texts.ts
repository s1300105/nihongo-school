/** Every Japanese text of the content that has kanji, with how its kanji are read. Node only (reads files). */
import { FRIENDS, N4_GUESTS } from "@/lib/friends";
import { ARRIVALS, GATE_LINES } from "@/lib/speech";
import { countedTexts, japaneseRuns, readUnits, type Unit } from "./furigana-build";
import { loadPlaces, notesFor, placeFiles, tokenizer } from "./offline";

export const FURIGANA_RANKS = ["n5", "n4"];

export async function furiganaTexts(): Promise<Map<string, Unit[]>> {
  const runs = new Set<string>();
  for (const rank of FURIGANA_RANKS) {
    japaneseRuns(loadPlaces(rank).places.flatMap((p) => p.items.map((i) => i.label)), runs);
    for (const [, , file] of placeFiles(rank)) japaneseRuns([file, Object.keys(file.words ?? {})], runs);
    const { notes, grammarNotes, explanations } = notesFor(rank);
    japaneseRuns([notes, grammarNotes, explanations], runs);
  }
  japaneseRuns([ARRIVALS, GATE_LINES, FRIENDS, N4_GUESTS], runs);
  for (const t of countedTexts()) runs.add(t);
  const tk = await tokenizer();
  const texts = new Map<string, Unit[]>();
  const unread: string[] = [];
  for (const text of runs)
    try {
      texts.set(text, readUnits(tk, text));
    } catch (e) {
      unread.push((e as Error).message);
    }
  if (unread.length) throw new Error(`${unread.join("\n")}\n読みの決まりを lib/syllabus/furigana-build.ts に足す`);
  return texts;
}
