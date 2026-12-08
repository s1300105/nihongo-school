"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import { enqueue } from "@/lib/server/admin";

const Rank = z.enum(["n5", "n4", "n3", "n2", "n1"]);
const UnitFields = z.object({
  title: z.string().trim().min(1).max(80),
  goal: z.string().trim().min(1).max(300),
  focus: z.array(z.string().trim().min(1).max(60)).max(12),
  lessons: z.coerce.number().int().min(1).max(12),
});

/** Focus points: one per line (or separated by "、" / ","). */
const splitFocus = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(/\n|、|,/)
    .map((x) => x.trim())
    .filter(Boolean);

function unitFields(formData: FormData) {
  return UnitFields.parse({
    title: formData.get("title"),
    goal: formData.get("goal"),
    focus: splitFocus(formData.get("focus")),
    lessons: formData.get("lessons"),
  });
}

function refresh(rank: string) {
  revalidatePath("/studio/curriculum");
  revalidatePath("/studio/ranks");
  revalidatePath("/roadmap");
  revalidatePath("/home");
  redirect(`/studio/curriculum?rank=${rank}&saved=1`);
}

export async function saveUnit(formData: FormData) {
  const s = await requireArea("studio");
  const id = z.string().uuid().parse(formData.get("id"));
  const fields = unitFields(formData);
  const { data, error } = await s.supabase.from("units").update(fields).eq("id", id).select("rank").single();
  if (error) throw new Error(error.message);
  refresh(data.rank);
}

export async function addUnit(formData: FormData) {
  const s = await requireArea("studio");
  const rank = Rank.parse(formData.get("rank"));
  const fields = unitFields(formData);
  const { data: last } = await s.supabase.from("units").select("position").eq("rank", rank).order("position", { ascending: false }).limit(1);
  const { error } = await s.supabase.from("units").insert({ ...fields, rank, position: (last?.[0]?.position ?? 0) + 1 });
  if (error) throw new Error(error.message);
  refresh(rank);
}

async function nextCode(supabase: Awaited<ReturnType<typeof requireArea>>["supabase"]) {
  const { data } = await supabase.from("sets").select("code").order("code", { ascending: false }).limit(500);
  return Math.max(0, ...(data ?? []).map((r) => Number(r.code.slice(1)) || 0)) + 1;
}

/** Dialogue sets for a unit's empty lessons: one scene per line, drafted by the AI with the unit's goal in mind. */
export async function createUnitSets(formData: FormData) {
  const s = await requireArea("studio");
  const unitId = z.string().uuid().parse(formData.get("unitId"));
  const category = String(formData.get("category") ?? "").trim();
  const scenes = String(formData.get("scenes") ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const { data: unit, error: unitError } = await s.supabase.from("units").select("id, rank, title, goal, focus, lessons").eq("id", unitId).single();
  if (unitError) throw new Error(unitError.message);
  const { data: taken } = await s.supabase.from("sets").select("unit_lesson").eq("unit_id", unitId).neq("status", "archived");
  const used = new Set((taken ?? []).map((t) => t.unit_lesson));
  const empty = Array.from({ length: unit.lessons }, (_, i) => i + 1).filter((n) => !used.has(n));
  const todo = scenes.slice(0, empty.length);
  if (!todo.length) redirect(`/studio/curriculum?rank=${unit.rank}&error=empty#unit-${unit.id}`);

  let n = await nextCode(s.supabase);
  for (const [i, scene] of todo.entries()) {
    const code = `S${String(n++).padStart(3, "0")}`;
    const { data, error } = await s.supabase
      .from("sets")
      .insert({
        code,
        material_type: "dialogue",
        level: unit.rank,
        title: scene.slice(0, 80),
        unit_id: unit.id,
        unit_lesson: empty[i],
        inputs: { category, scene, style: "polite", unit: { title: unit.title, goal: unit.goal, focus: unit.focus } },
        created_by: s.userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await enqueue("set.generate", { set_id: data.id }, `set.generate:${data.id}`);
  }
  revalidatePath("/studio");
  revalidatePath("/studio/curriculum");
  revalidatePath("/studio/ranks");
  redirect(`/studio/curriculum?rank=${unit.rank}&created=${todo.length}#unit-${unit.id}`);
}

/** Put a set in a unit's lesson (or take it off the path). */
export async function placeSet(formData: FormData) {
  const s = await requireArea("studio");
  const id = z.string().uuid().parse(formData.get("id"));
  const slot = String(formData.get("slot") ?? "");
  const [unitId, lesson] = slot ? slot.split(":") : [null, null];
  const { error } = await s.supabase
    .from("sets")
    .update({ unit_id: unitId ? z.string().uuid().parse(unitId) : null, unit_lesson: lesson ? Number(lesson) : null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/studio/sets/${id}`);
  revalidatePath("/studio/curriculum");
  revalidatePath("/roadmap");
}
