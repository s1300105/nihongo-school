"use server";

import { revalidatePath } from "next/cache";
import { isIssue, type Issue, type Shown, type Verdict } from "@/lib/admin-review";
import { requireAdmin } from "@/lib/auth";

export type ReviewResult = { ok: true; updatedAt: string } | { error: string };

/** Records an admin's review of one thing in a place (fine, or a problem with its kinds and a comment). */
export async function saveReview(input: { placeId: string; item: string; shown: Shown; verdict: Verdict; issues: string[]; comment: string }): Promise<ReviewResult> {
  const s = await requireAdmin();
  if (input.verdict !== "ok" && input.verdict !== "problem") return { error: "判定が正しくありません" };
  const issues: Issue[] = input.verdict === "problem" ? [...new Set(input.issues.filter(isIssue))] : [];
  const comment = input.verdict === "problem" ? input.comment.slice(0, 2000) : "";
  if (input.verdict === "problem" && !issues.length && !comment.trim()) return { error: "問題の種類かコメントを入れてください" };
  const { data, error } = await s.supabase
    .from("content_reviews")
    .upsert(
      { place_id: input.placeId, item: input.item.slice(0, 600), shown: input.shown, verdict: input.verdict, issues, comment, resolved: false, reviewed_by: s.userId },
      { onConflict: "place_id,item" },
    )
    .select("updated_at")
    .single();
  if (error) return { error: error.message };
  revalidatePath("/admin/content");
  return { ok: true, updatedAt: data.updated_at as string };
}

/** Takes a review back (the thing is unreviewed again). */
export async function clearReview(input: { placeId: string; item: string }): Promise<{ ok: true } | { error: string }> {
  const s = await requireAdmin();
  const { error } = await s.supabase.from("content_reviews").delete().eq("place_id", input.placeId).eq("item", input.item);
  if (error) return { error: error.message };
  revalidatePath("/admin/content");
  return { ok: true };
}

/** Marks a problem as dealt with (or open again). */
export async function setResolved(input: { placeId: string; item: string; resolved: boolean }): Promise<{ ok: true } | { error: string }> {
  const s = await requireAdmin();
  const { error } = await s.supabase.from("content_reviews").update({ resolved: input.resolved }).eq("place_id", input.placeId).eq("item", input.item).eq("verdict", "problem");
  if (error) return { error: error.message };
  revalidatePath("/admin/content");
  revalidatePath("/admin/content/issues");
  return { ok: true };
}
