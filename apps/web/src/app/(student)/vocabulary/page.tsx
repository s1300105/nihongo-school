import { requireSession } from "@/lib/auth";
import { myWords, searchWords } from "@/lib/server/dictionary";
import { DictionarySearch } from "./search";

/** Words → Search: look up any word (N5–N1) by kanji, kana, romaji or English; without a search, the words met. */
export default async function VocabularySearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const s = await requireSession();
  const results = q.trim() ? await searchWords(s, q) : await myWords(s);
  return <DictionarySearch query={q} results={results} />;
}
