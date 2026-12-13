import { requireSession } from "@/lib/auth";
import { myWords, searchWords } from "@/lib/server/dictionary";
import { DictionarySearch } from "./search";

/** Look up any word (N5–N1) by kanji, kana, romaji or English; without a search, the words met in lessons. */
export default async function Dictionary({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const s = await requireSession();
  const results = q.trim() ? await searchWords(s, q) : await myWords(s);
  return <DictionarySearch query={q} results={results} />;
}
