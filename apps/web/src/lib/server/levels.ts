import "server-only";
import { analyze, candidateForms, type Level, type VocabEntry } from "@/lib/levels/analyze";
import type { Session } from "@/lib/auth";
import { tokenize } from "@/lib/server/tokenizer";

const KANJI = /[一-鿿]/g;

/** Vocabulary and kanji levels of a text, looked up in the vocab and kanji tables. */
export async function analyzeText(s: Session, text: string, level: Level) {
  const tokens = await tokenize(text);
  const forms = candidateForms(tokens);
  const entries: VocabEntry[] = [];
  for (let i = 0; i < forms.length; i += 800) {
    const { data, error } = await s.supabase.rpc("lookup_vocab", { p_forms: forms.slice(i, i + 800) });
    if (error) throw new Error(error.message);
    entries.push(...((data ?? []) as VocabEntry[]));
  }
  const chars = [...new Set(text.match(KANJI) ?? [])];
  const kanji = new Map<string, number>();
  for (let i = 0; i < chars.length; i += 500) {
    const { data, error } = await s.supabase.from("kanji").select("kanji, jlpt").in("kanji", chars.slice(i, i + 500));
    if (error) throw new Error(error.message);
    for (const k of data ?? []) if (k.jlpt) kanji.set(k.kanji, k.jlpt);
  }
  return analyze(tokens, entries, kanji, level);
}
