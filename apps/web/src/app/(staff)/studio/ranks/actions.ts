"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import { enqueue } from "@/lib/server/admin";

const Rank = z.enum(["n5", "n4", "n3", "n2", "n1"]);
const int = (v: FormDataEntryValue | null, min: number, max: number) => z.coerce.number().int().min(min).max(max).parse(v);

/** Admins tune what a rank asks for before its final test. */
export async function saveRequirements(formData: FormData) {
  const s = await requireArea("admin");
  const rank = Rank.parse(formData.get("rank"));
  const { error } = await s.supabase
    .from("rank_requirements")
    .update({
      min_weeks: int(formData.get("min_weeks"), 0, 520),
      min_sets: int(formData.get("min_sets"), 0, 520),
      min_acquired: int(formData.get("min_acquired"), 0, 5000),
      pass_score: int(formData.get("pass_score"), 1, 100),
      retake_days: int(formData.get("retake_days"), 0, 365),
      needs_teacher_ok: formData.get("needs_teacher_ok") === "on",
      updated_at: new Date().toISOString(),
    })
    .eq("rank", rank);
  if (error) throw new Error(error.message);
  await s.supabase.from("audit_log").insert({ actor_id: s.userId, action: "rank.requirements", target_type: "rank", target_id: null, details: { rank } });
  revalidatePath("/studio/ranks");
}

async function nextCode(supabase: Awaited<ReturnType<typeof requireArea>>["supabase"]) {
  const { data } = await supabase.from("sets").select("code").order("code", { ascending: false }).limit(500);
  return Math.max(0, ...(data ?? []).map((r) => Number(r.code.slice(1)) || 0)) + 1;
}

/** Many dialogue sets at once for one rank: one scene per line, each drafted by the AI. */
export async function bulkCreateSets(formData: FormData) {
  const s = await requireArea("studio");
  const rank = Rank.parse(formData.get("rank"));
  const category = String(formData.get("category") ?? "").trim();
  const scenes = String(formData.get("scenes") ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 20);
  if (!scenes.length) redirect("/studio/ranks?error=empty");
  let n = await nextCode(s.supabase);
  for (const scene of scenes) {
    const code = `S${String(n++).padStart(3, "0")}`;
    const { data, error } = await s.supabase
      .from("sets")
      .insert({ code, material_type: "dialogue", level: rank, title: scene.slice(0, 80), inputs: { category, scene, style: "polite" }, created_by: s.userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await enqueue("set.generate", { set_id: data.id }, `set.generate:${data.id}`);
  }
  revalidatePath("/studio/ranks");
  revalidatePath("/studio");
  redirect(`/studio/ranks?created=${scenes.length}&rank=${rank}`);
}

const Question = z.object({
  id: z.string().min(1).max(40),
  section: z.enum(["vocabulary", "grammar", "reading", "listening"]).optional(),
  prompt: z.string().min(1).max(500),
  passage: z.string().max(2000).optional(),
  choices: z.array(z.string().min(1).max(200)).min(2).max(6),
});

/** Save a rank's final test: questions (students see these) and the answer key (only staff do). */
export async function saveRankTest(formData: FormData) {
  const s = await requireArea("studio");
  const rank = Rank.parse(formData.get("rank"));
  const testId = String(formData.get("testId") ?? "");
  const back = (msg: string) => redirect(`/studio/ranks/${rank}?error=${encodeURIComponent(msg)}`);
  let questions: z.infer<typeof Question>[];
  let key: Record<string, number>;
  try {
    questions = z.array(Question).min(1).max(100).parse(JSON.parse(String(formData.get("questions"))));
    key = z.record(z.string(), z.number().int().min(0)).parse(JSON.parse(String(formData.get("key"))));
  } catch {
    return back("問題か答えの形式が正しくありません（JSON）");
  }
  const ids = new Set(questions.map((q) => q.id));
  if (ids.size !== questions.length) return back("問題のidが重複しています");
  for (const q of questions) {
    if (!(q.id in key)) return back(`答えがない問題があります：${q.id}`);
    if (key[q.id] >= q.choices.length) return back(`答えの番号が選択肢の数を超えています：${q.id}`);
  }
  const status = z.enum(["draft", "published"]).parse(formData.get("status"));
  const title = String(formData.get("title") ?? "").trim() || `${rank.toUpperCase()} final test`;
  if (status === "published") {
    // Only one published test per rank: the previous one is archived.
    await s.supabase.from("rank_tests").update({ status: "archived" }).eq("rank", rank).eq("status", "published").neq("id", testId || "00000000-0000-0000-0000-000000000000");
  }
  let id = testId;
  if (id) {
    const { error } = await s.supabase.from("rank_tests").update({ title, questions, status, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return back(error.message);
  } else {
    const { data, error } = await s.supabase.from("rank_tests").insert({ rank, title, questions, status, created_by: s.userId }).select("id").single();
    if (error) return back(error.message);
    id = data.id;
  }
  const { error } = await s.supabase.from("rank_test_keys").upsert({ test_id: id, answers: key });
  if (error) return back(error.message);
  revalidatePath("/studio/ranks");
  redirect(`/studio/ranks/${rank}?saved=1`);
}
