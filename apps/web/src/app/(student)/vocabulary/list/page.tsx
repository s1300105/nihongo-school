import { requireSession } from "@/lib/auth";
import type { GlossEntry } from "@/lib/glossary";
import { must } from "@/lib/server/rows";
import { WordList } from "./word-list";

/** Words → Word list: the words the student saved from word cards, newest first. */
export default async function SavedWords() {
  const s = await requireSession();
  const { data } = await must(
    s.supabase
      .from("saved_words")
      .select("label, reading, meaning, level, picture, code, created_at")
      .eq("student_id", s.userId)
      .order("created_at", { ascending: false })
      .limit(2000),
  );
  const words: GlossEntry[] = (data ?? []).map((w) => ({
    code: w.code ?? `${w.label}|${w.reading}`,
    label: w.label,
    reading: w.reading,
    meaning: w.meaning,
    ...(w.level ? { level: w.level } : {}),
    ...(w.picture ? { picture: w.picture } : {}),
  }));
  return <WordList words={words} />;
}
