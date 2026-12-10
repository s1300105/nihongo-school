"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import { importLevelData } from "@/lib/server/level-import";

const Role = z.enum(["student", "lead_teacher", "content_creator", "support", "admin"]);

export async function retryJob(formData: FormData) {
  const s = await requireArea("admin");
  const { error } = await s.supabase
    .from("jobs")
    .update({ status: "queued", attempts: 0, run_after: new Date().toISOString(), locked_until: null, last_error: null })
    .eq("id", String(formData.get("id")))
    .eq("status", "failed");
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

export async function grantRole(formData: FormData) {
  const s = await requireArea("admin");
  const userId = String(formData.get("userId"));
  const role = Role.parse(formData.get("role"));
  const { error } = await s.supabase.from("user_roles").insert({ user_id: userId, role });
  if (error && error.code !== "23505") throw new Error(error.message);
  await s.supabase.from("audit_log").insert({ actor_id: s.userId, action: "role.grant", target_type: "user", target_id: userId, details: { role } });
  revalidatePath("/admin");
}

export async function revokeRole(formData: FormData) {
  const s = await requireArea("admin");
  const userId = String(formData.get("userId"));
  const role = Role.parse(formData.get("role"));
  if (userId === s.userId && role === "admin") throw new Error("自分の管理者権限は外せません");
  await s.supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role);
  await s.supabase.from("audit_log").insert({ actor_id: s.userId, action: "role.revoke", target_type: "user", target_id: userId, details: { role } });
  revalidatePath("/admin");
}

/** Loads the level data bundled with the app (data/levels) into the vocab, kanji and grammar tables. */
export async function importLevels() {
  const s = await requireArea("admin");
  const counts = await importLevelData();
  await s.supabase.from("audit_log").insert({ actor_id: s.userId, action: "levels.import", target_type: "data", target_id: null, details: counts });
  revalidatePath("/admin");
  revalidatePath("/studio/levels");
}
