"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import { importLevelData } from "@/lib/server/level-import";

const Role = z.enum(["student", "teacher", "lead_teacher", "content_creator", "support", "admin"]);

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
  if (role === "teacher" || role === "lead_teacher") {
    await s.supabase.from("teachers").upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });
  }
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

export async function updatePayout(formData: FormData) {
  const s = await requireArea("admin");
  const id = String(formData.get("id"));
  const status = z.enum(["approved", "paid"]).parse(formData.get("status"));
  const patch = status === "paid" ? { status, paid_at: new Date().toISOString() } : { status, approved_by: s.userId };
  const { error } = await s.supabase.from("teacher_payouts").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

export async function updateTeacher(formData: FormData) {
  const s = await requireArea("admin");
  const { error } = await s.supabase
    .from("teachers")
    .update({
      status: z.enum(["training", "active", "inactive"]).parse(formData.get("status")),
      rate_group_jpy: Number(formData.get("rateGroup")),
      rate_private_jpy: Number(formData.get("ratePrivate")),
    })
    .eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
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
