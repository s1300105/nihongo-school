"use server";

import { revalidatePath } from "next/cache";
import { isIssue } from "@/lib/admin-review";
import { requireAdmin } from "@/lib/auth";
import { type CheckSentence, isSentenceItem, shownOfSentence } from "@/lib/sentence-check";

type Result = { ok: true } | { error: string };
const MOST = 500;

/** Ticks a sentence as odd; what is odd about it (kinds, comment) may come later or never. */
export async function markWrong(input: { placeId: string; sentence: CheckSentence; issues: string[]; comment: string }): Promise<Result> {
  return save(input.placeId, [input.sentence], { verdict: "problem", issues: [...new Set(input.issues.filter(isIssue))], comment: input.comment.slice(0, 2000) });
}

/** Passes sentences: nothing odd in them. */
export async function passSentences(input: { placeId: string; sentences: CheckSentence[] }): Promise<Result> {
  return save(input.placeId, input.sentences, { verdict: "ok", issues: [], comment: "" });
}

/** Takes a sentence's answer back: it is unchecked again. */
export async function uncheckSentence(input: { placeId: string; item: string }): Promise<Result> {
  const s = await requireAdmin();
  if (!isSentenceItem(input.item)) return { error: "例文ではありません" };
  const { error } = await s.supabase.from("content_reviews").delete().eq("place_id", input.placeId).eq("item", input.item);
  if (error) return { error: error.message };
  revalidatePath("/admin/sentences");
  return { ok: true };
}

async function save(placeId: string, sentences: CheckSentence[], answer: { verdict: "ok" | "problem"; issues: string[]; comment: string }): Promise<Result> {
  const s = await requireAdmin();
  if (!sentences.length || sentences.length > MOST || !sentences.every((x) => isSentenceItem(x.item))) return { error: "例文ではありません" };
  const { error } = await s.supabase
    .from("content_reviews")
    .upsert(
      sentences.map((x) => ({ place_id: placeId, item: x.item, shown: shownOfSentence(x), ...answer, resolved: false, reviewed_by: s.userId })),
      { onConflict: "place_id,item" },
    );
  if (error) return { error: error.message };
  // (so that the page is right when it is come back to)
  revalidatePath("/admin/sentences");
  return { ok: true };
}
