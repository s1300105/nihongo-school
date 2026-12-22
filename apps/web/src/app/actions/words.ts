"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { GrammarDetailView } from "@/components/grammar-card";
import { entriesIn, type GlossEntry } from "@/lib/glossary";
import { grammarPoints, myWords } from "@/lib/server/dictionary";

const PICTURE = /^\/words\/V\d+\.webp$/;
const LEVEL = /^N[1-5]$/;

/** Whether a word is in the student's word list. */
export async function isSaved(label: string, reading: string): Promise<boolean> {
  const s = await requireSession();
  const { count } = await s.supabase.from("saved_words").select("label", { count: "exact", head: true }).eq("student_id", s.userId).eq("label", label).eq("reading", reading ?? "");
  return (count ?? 0) > 0;
}

/** Adds a word (as shown on its card) to the student's word list, or takes it out. Returns whether it is saved. */
export async function setSaved(entry: GlossEntry, save: boolean): Promise<boolean> {
  const s = await requireSession();
  const reading = entry.reading ?? "";
  if (!save) {
    await s.supabase.from("saved_words").delete().eq("student_id", s.userId).eq("label", entry.label).eq("reading", reading);
    revalidatePath("/vocabulary/list");
    return false;
  }
  const { error } = await s.supabase.from("saved_words").upsert(
    {
      student_id: s.userId,
      label: entry.label.slice(0, 60),
      reading: reading.slice(0, 60),
      meaning: (entry.meaning ?? "").slice(0, 300),
      level: entry.level && LEVEL.test(entry.level) ? entry.level : null,
      picture: entry.picture && PICTURE.test(entry.picture) ? entry.picture : null,
      code: entry.code?.slice(0, 130) ?? null,
    },
    { onConflict: "student_id,label,reading", ignoreDuplicates: true },
  );
  revalidatePath("/vocabulary/list");
  return !error;
}

/** The words met in lessons after the first `from` of them (the dictionary's start page has those). */
export async function moreWords(from: number): Promise<GlossEntry[]> {
  const s = await requireSession();
  return (await myWords(s)).slice(Math.max(0, Math.floor(Number(from) || 0)));
}

/** A grammar point the student has met, explained in full, with the words met that can be tapped in it. */
export async function grammarDetail(code: string): Promise<{ detail: GrammarDetailView; words: GlossEntry[] } | null> {
  const s = await requireSession();
  const [points, words] = await Promise.all([grammarPoints(s), myWords(s)]);
  const g = points.find((x) => x.met && x.code === code);
  if (!g) return null;
  const detail = g.detail ?? { form: [], points: [], examples: g.examples, mistakes: [] };
  return { detail, words: entriesIn(detail, words) };
}
