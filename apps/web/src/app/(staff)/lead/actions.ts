"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireArea } from "@/lib/auth";
import { substitutionErrorJa } from "@/lib/substitutions";

export async function assignSubstitute(formData: FormData) {
  const s = await requireArea("lead");
  const teacher = String(formData.get("teacherId") || "");
  if (!teacher) redirect(`/lead?error=${encodeURIComponent("代講の講師を選んでください。")}`);
  const { error } = await s.supabase.rpc("accept_substitution", { p_id: String(formData.get("id")), p_teacher: teacher });
  if (error) redirect(`/lead?error=${encodeURIComponent(substitutionErrorJa(error.message))}`);
  revalidatePath("/lead");
}

export async function cancelSubstituteRequest(formData: FormData) {
  const s = await requireArea("lead");
  const { error } = await s.supabase.rpc("cancel_substitution", { p_id: String(formData.get("id")) });
  if (error) redirect(`/lead?error=${encodeURIComponent(substitutionErrorJa(error.message))}`);
  revalidatePath("/lead");
}
