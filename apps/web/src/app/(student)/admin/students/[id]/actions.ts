"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { RANKS } from "@/lib/rank";

export type ActionResult = { ok?: string; error?: string } | null;

const done = (id: string, ok: string, error: { message: string } | null): ActionResult => {
  if (error) return { error: error.message };
  revalidatePath(`/admin/students/${id}`);
  revalidatePath("/admin");
  return { ok };
};

/** Starts the student over (their lessons and memory; with "game", also their cucumbers and streak). */
export async function resetProgress(_: ActionResult, form: FormData): Promise<ActionResult> {
  const s = await requireAdmin();
  const id = String(form.get("id"));
  const game = form.get("game") === "1";
  const { error } = await s.supabase.rpc("admin_reset_progress", { p_student: id, p_game: game });
  return done(id, game ? "学習とゲームの記録をリセットしました" : "学習の記録をリセットしました", error);
}

/** Gives or takes the admin role (it takes effect when that account's sign-in next refreshes). */
export async function setAdmin(_: ActionResult, form: FormData): Promise<ActionResult> {
  const s = await requireAdmin();
  const id = String(form.get("id"));
  const on = form.get("on") === "1";
  const { error } = await s.supabase.rpc("admin_set_admin", { p_user: id, p_on: on });
  return done(id, on ? "管理者にしました" : "管理者を外しました", error);
}

/** Sets the student's rank; none sends them back to the placement test. */
export async function setLevel(_: ActionResult, form: FormData): Promise<ActionResult> {
  const s = await requireAdmin();
  const id = String(form.get("id"));
  const raw = String(form.get("level") ?? "");
  if (raw && !(RANKS as readonly string[]).includes(raw)) return { error: "Rank が正しくありません" };
  const { error } = await s.supabase.rpc("admin_set_level", { p_student: id, p_level: raw || null });
  return done(id, raw ? `Rank を ${raw.toUpperCase()} にしました` : "Rank を外しました（次に開くとレベル判定）", error);
}
