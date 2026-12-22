import { requireSession } from "@/lib/auth";
import { myWords, searchWords } from "@/lib/server/dictionary";
import { DictionarySearch } from "./search";

const FIRST_WORDS = 60;

/** Words → Search: look up any word (N5–N1) by kanji, kana, romaji or English; without a search, the words met. */
export default async function VocabularySearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const s = await requireSession();
  if (q.trim()) return <DictionarySearch query={q} results={await searchWords(s, q)} />;
  // (the rest of a long list is asked for when its end comes near: moreWords)
  const mine = await myWords(s);
  return <DictionarySearch query={q} results={mine.slice(0, FIRST_WORDS)} rest={Math.max(0, mine.length - FIRST_WORDS)} />;
}
