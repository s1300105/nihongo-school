"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import { enqueue } from "@/lib/server/admin";
import { checkSet } from "@/lib/server/syllabus";
import { weekStart } from "@/lib/week";

const f = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function nextCode(supabase: Awaited<ReturnType<typeof requireArea>>["supabase"]) {
  const { data } = await supabase.from("sets").select("code").order("code", { ascending: false }).limit(200);
  const max = Math.max(0, ...(data ?? []).map((r) => Number(r.code.slice(1)) || 0));
  return `S${String(max + 1).padStart(3, "0")}`;
}

export async function createSet(formData: FormData) {
  const s = await requireArea("studio");
  const type = z.enum(["dialogue", "news"]).parse(formData.get("material_type"));
  const level = z.enum(["n5", "n4", "n3", "n2", "n1"]).parse(formData.get("level"));
  const inputs =
    type === "dialogue"
      ? {
          category: f(formData, "category"),
          scene: f(formData, "scene"),
          characters: { a: f(formData, "char_a"), b: f(formData, "char_b") },
          relationship: f(formData, "relationship"),
          style: f(formData, "style") || "polite",
          variation: f(formData, "variation"),
          notes: f(formData, "notes"),
        }
      : {
          scene: f(formData, "scene"),
          source: { media: f(formData, "src_media"), date: f(formData, "src_date"), url: f(formData, "src_url") },
          facts: Object.fromEntries(["when", "where", "who", "what", "numbers", "background"].map((k) => [k, f(formData, `fact_${k}`)])),
          notes: f(formData, "notes"),
        };
  const code = await nextCode(s.supabase);
  const { data, error } = await s.supabase
    .from("sets")
    .insert({ code, material_type: type, level, title: f(formData, "title"), inputs, created_by: s.userId })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await enqueue("set.generate", { set_id: data.id }, `set.generate:${data.id}:${Date.now()}`);
  redirect(`/studio/sets/${data.id}`);
}

export async function regenerate(formData: FormData) {
  await requireArea("studio");
  const id = f(formData, "id");
  await enqueue("set.generate", { set_id: id }, `set.generate:${id}:${Date.now()}`);
  revalidatePath(`/studio/sets/${id}`);
}

export async function recheck(formData: FormData) {
  await requireArea("studio");
  const id = f(formData, "id");
  await enqueue("set.level_check", { set_id: id }, `set.level_check:${id}:${Date.now()}`);
  revalidatePath(`/studio/sets/${id}`);
}

export async function setStatus(formData: FormData) {
  const s = await requireArea("studio");
  const id = f(formData, "id");
  const status = z.enum(["draft", "review", "approved", "archived"]).parse(formData.get("status"));
  if (status === "approved") {
    // A set in a syllabus place is checked first; it stays in review while the check finds problems.
    const check = await checkSet(s, id);
    if (check && !check.ok) {
      revalidatePath(`/studio/sets/${id}`);
      return;
    }
  }
  const { error } = await s.supabase.from("sets").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/studio/sets/${id}`);
  revalidatePath("/studio");
}

export async function schedule(formData: FormData) {
  const s = await requireArea("studio");
  const id = f(formData, "id");
  const date = f(formData, "week");
  const { data: set } = await s.supabase.from("sets").select("level").eq("id", id).single();
  if (!set || !date) throw new Error("missing week");
  const week = weekStart(new Date(`${date}T12:00:00Z`), "UTC");
  const { error } = await s.supabase.from("set_schedule").upsert({ level: set.level, week_start: week, set_id: id });
  if (error) throw new Error(error.message);
  // Published on the Friday before the week starts, 09:00 UTC, so students can prepare over the weekend.
  const publishAt = new Date(`${week}T09:00:00Z`);
  publishAt.setUTCDate(publishAt.getUTCDate() - 3);
  await s.supabase.from("sets").update({ publish_at: publishAt.toISOString() }).eq("id", id);
  revalidatePath(`/studio/sets/${id}`);
}

export async function saveExpression(formData: FormData) {
  const s = await requireArea("studio");
  const id = f(formData, "id");
  const position = Number(formData.get("position"));
  const { error } = await s.supabase
    .from("set_expressions")
    .update({
      expression: f(formData, "expression"),
      reading: f(formData, "reading"),
      meaning_en: f(formData, "meaning_en"),
      example_ja: f(formData, "example_ja"),
      example_en: f(formData, "example_en"),
    })
    .eq("set_id", id)
    .eq("position", position);
  if (error) throw new Error(error.message);
  revalidatePath(`/studio/sets/${id}`);
}

/** Power edit: the body / practice / lesson guide as JSON. The level check runs again afterwards. */
export async function saveContentJson(formData: FormData) {
  const s = await requireArea("studio");
  const id = f(formData, "id");
  const field = z.enum(["body", "practice", "comprehension"]).parse(formData.get("field"));
  let value: unknown;
  try {
    value = JSON.parse(String(formData.get("json")));
  } catch {
    throw new Error("JSONの形式が正しくありません");
  }
  const patch: Record<string, unknown> = { [field]: value, updated_at: new Date().toISOString() };
  if (field === "body") patch.body_furigana_html = null;
  const { error } = await s.supabase.from("set_contents").update(patch).eq("set_id", id);
  if (error) throw new Error(error.message);
  if (field === "body") await enqueue("set.level_check", { set_id: id }, `set.level_check:${id}:${Date.now()}`);
  revalidatePath(`/studio/sets/${id}`);
}

/** Puts a set in a syllabus place (or takes it out), then checks it against what is taught by then. */
export async function placeInSyllabus(formData: FormData) {
  const s = await requireArea("studio");
  const id = f(formData, "id");
  const place = f(formData, "place") || null;
  const { error } = await s.supabase.from("sets").update({ syllabus_place_id: place }).eq("id", id);
  if (error) throw new Error(error.message);
  if (place) await checkSet(s, id);
  revalidatePath(`/studio/sets/${id}`);
}

export async function runSyllabusCheck(formData: FormData) {
  const s = await requireArea("studio");
  const id = f(formData, "id");
  await checkSet(s, id);
  revalidatePath(`/studio/sets/${id}`);
}
