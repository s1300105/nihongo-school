import "server-only";
import type { Session } from "@/lib/auth";
import type { Level } from "@/lib/levels/analyze";
import { analyzeText } from "@/lib/server/levels";
import { tokenize } from "@/lib/server/tokenizer";
import { checkSyllabus, type Problem, type Syllabus, type SyllabusItem } from "@/lib/syllabus/check";

export type SyllabusPlace = { id: string; seq: number; number: number; town: number; townJa: string; townEn: string; sceneJa: string; canDo: string };

/** The towns and places of a rank, in order. */
export async function syllabusPlaces(s: Session, rank: Level): Promise<SyllabusPlace[]> {
  const { data, error } = await s.supabase
    .from("syllabus_places")
    .select("id, seq, number, scene_ja, can_do_en, syllabus_towns(number, name_ja, name_en)")
    .eq("rank", rank)
    .order("seq");
  if (error) throw new Error(error.message);
  return (data ?? []).map((p) => {
    const t = p.syllabus_towns as unknown as { number: number; name_ja: string; name_en: string };
    return { id: p.id, seq: p.seq, number: p.number, town: t.number, townJa: t.name_ja, townEn: t.name_en, sceneJa: p.scene_ja, canDo: p.can_do_en };
  });
}

/** Everything a rank's syllabus teaches, with the place each item is taught in. */
export async function loadSyllabus(s: Session, rank: Level): Promise<Syllabus> {
  const places = new Map((await syllabusPlaces(s, rank)).map((p) => [p.id, p]));
  const items: SyllabusItem[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await s.supabase
      .from("syllabus_items")
      .select("kind, code, label, reading, tier, place_id, details, vocab(lemma, reading)")
      .eq("rank", rank)
      .order("code")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const x of data ?? []) {
      const p = places.get(x.place_id);
      if (!p) continue;
      const details = (x.details ?? {}) as { script?: "hiragana" | "katakana"; kind?: string };
      items.push({
        kind: x.kind as SyllabusItem["kind"],
        code: x.code,
        label: x.label,
        reading: x.reading,
        tier: x.tier as SyllabusItem["tier"],
        seq: p.seq,
        place: `${p.townJa} ${p.number}`,
        vocab: (x.vocab as unknown as { lemma: string; reading: string } | null) ?? null,
        script: details.script,
        rule: details.kind === "rule",
      });
    }
    if ((data ?? []).length < 1000) break;
  }
  const { data: ex, error } = await s.supabase.from("syllabus_exceptions").select("form").eq("rank", rank);
  if (error) throw new Error(error.message);
  return { items, exceptions: (ex ?? []).map((e) => e.form) };
}

/** Problems of one text for a place (what it uses before the syllabus teaches it). */
export async function checkTexts(s: Session, rank: Level, texts: string[], seq: number, syllabus?: Syllabus): Promise<Problem[]> {
  const sy = syllabus ?? (await loadSyllabus(s, rank));
  const text = texts.filter((t) => t.trim()).join("\n");
  if (!text) return [];
  const [tokens, analysis] = await Promise.all([tokenize(text), analyzeText(s, text, rank)]);
  return checkSyllabus(text, tokens, analysis, sy, seq);
}

const JAPANESE = /[ぁ-ゖァ-ヶ一-鿿]/;
/** Every Japanese string in a value (practice and quiz JSON), for the check. */
function japaneseStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") {
    if (JAPANESE.test(v)) out.push(v);
  } else if (Array.isArray(v)) v.forEach((x) => japaneseStrings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => japaneseStrings(x, out));
  return out;
}

export type SyllabusCheck = { ok: boolean; checked_at: string; place_id: string; problems: Problem[] };

/** Checks a set against its place and stores the result on the set (the database needs it to approve). */
export async function checkSet(s: Session, setId: string): Promise<SyllabusCheck | null> {
  const { data: set } = await s.supabase.from("sets").select("id, level, syllabus_place_id").eq("id", setId).maybeSingle();
  if (!set?.syllabus_place_id) return null;
  const [{ data: place }, { data: content }, { data: expressions }, { data: grammar }] = await Promise.all([
    s.supabase.from("syllabus_places").select("seq").eq("id", set.syllabus_place_id).single(),
    s.supabase.from("set_contents").select("body, comprehension, practice").eq("set_id", setId).maybeSingle(),
    s.supabase.from("set_expressions").select("expression, example_ja").eq("set_id", setId),
    s.supabase.from("set_grammar").select("examples").eq("set_id", setId).maybeSingle(),
  ]);
  if (!place) return null;
  const body = (content?.body ?? {}) as { lines?: { ja: string }[]; paragraphs?: string[] };
  const texts = [
    ...(body.lines ?? []).map((l) => l.ja),
    ...(body.paragraphs ?? []),
    ...(expressions ?? []).flatMap((e) => [e.expression, e.example_ja]),
    ...japaneseStrings(grammar?.examples),
    ...japaneseStrings(content?.comprehension),
    ...japaneseStrings(content?.practice),
  ];
  const problems = await checkTexts(s, set.level as Level, texts, place.seq);
  const result: SyllabusCheck = { ok: problems.length === 0, checked_at: new Date().toISOString(), place_id: set.syllabus_place_id, problems };
  const { error } = await s.supabase.from("sets").update({ syllabus_check: result }).eq("id", setId);
  if (error) throw new Error(error.message);
  return result;
}
