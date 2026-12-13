"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { GlossEntry } from "@/lib/glossary";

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
