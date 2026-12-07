"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";

export async function saveProfile(formData: FormData) {
  const s = await requireSession();
  const displayName = String(formData.get("displayName") ?? "").trim().slice(0, 60);
  const timezone = String(formData.get("timezone") ?? "UTC");
  const goal = String(formData.get("goal") ?? "").trim().slice(0, 200) || null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    throw new Error("Unknown time zone");
  }
  await s.supabase.from("profiles").update({ display_name: displayName, timezone }).eq("id", s.userId);
  await s.supabase.from("students").update({ goal }).eq("id", s.userId);
  revalidatePath("/account");
}

export async function setRecordingConsent(formData: FormData) {
  const s = await requireSession();
  const consent = formData.get("consent") === "yes";
  await s.supabase
    .from("students")
    .update({ recording_consent_at: consent ? new Date().toISOString() : null })
    .eq("id", s.userId);
  revalidatePath("/account");
}

export async function requestData(formData: FormData) {
  const s = await requireSession();
  const kind = formData.get("kind") === "delete" ? "delete" : "export";
  if (kind === "delete" && formData.get("confirm") !== "DELETE") throw new Error("Type DELETE to confirm");
  const { error } = await s.supabase.from("data_requests").insert({ user_id: s.userId, kind });
  if (error) throw new Error(error.message);
  revalidatePath("/account");
}
