"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { deleteOwnAccount } from "@/lib/server/account";
import { must } from "@/lib/server/rows";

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
  await must(s.supabase.from("profiles").update({ display_name: displayName, timezone }).eq("id", s.userId));
  await must(s.supabase.from("students").update({ goal }).eq("id", s.userId));
  revalidatePath("/account");
}

/** Deletes the account at once, then clears the cookies on this device. */
export async function deleteAccount(formData: FormData) {
  const s = await requireSession();
  if (formData.get("confirm") !== "DELETE") throw new Error("Type DELETE to confirm");
  await deleteOwnAccount(s.userId);
  await s.supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
