import "server-only";
import type { Session } from "@/lib/auth";
import { allRows } from "./rows";
import type { GlossEntry } from "@/lib/glossary";
import { toKana } from "@/lib/lesson/kana";
import type { BuiltPlace } from "@/lib/syllabus/content";
import { noteFields } from "@/lib/syllabus/gloss";

type VocabRow = { surface: string; reading: string; lemma: string; pos: string | null; jlpt: number | null; meaning_en: string | null; frequency_rank: number | null };
type ContentRow = { content: BuiltPlace; syllabus_places: { rank: string; scene_en: string; syllabus_towns: { name_en: string } | null } | null };

const hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const clean = (s: string) => s.replace(/[,()%*\\"'`]/g, " ").trim();

/** The words of every place with content, keyed by "label|reading", with where they are taught. */
async function lessonWords(s: Session) {
  const [{ data: rows }, { data: seen }] = await Promise.all([
    s.supabase.from("syllabus_content").select("content, syllabus_places!inner(rank, scene_en, syllabus_towns(name_en))"),
    allRows((from, to) => s.supabase.from("item_exposures").select("code, seen").eq("student_id", s.userId).order("rank").order("code").range(from, to)),
  ]);
  const met = new Map((seen ?? []).map((x) => [x.code, x.seen as number]));
  const out = new Map<string, GlossEntry>();
  for (const row of (rows ?? []) as unknown as ContentRow[]) {
    const place = Array.isArray(row.syllabus_places) ? row.syllabus_places[0] : row.syllabus_places;
    const town = place?.syllabus_towns ? (Array.isArray(place.syllabus_towns) ? place.syllabus_towns[0] : place.syllabus_towns) : null;
    for (const w of row.content.words ?? []) {
      out.set(`${w.label}|${w.reading}`, {
        code: w.code,
        label: w.label,
        reading: w.reading,
        meaning: w.meaning,
        ...(w.picture ? { picture: w.picture } : {}),
        ...(w.ja ? { example: { ja: w.ja, en: w.en } } : {}),
        ...(place ? { level: place.rank.toUpperCase(), where: [town?.name_en, place.scene_en].filter(Boolean).join(" · ") } : {}),
        ...(met.get(w.code) ? { seen: met.get(w.code) } : {}),
        ...(w.forms?.length ? { forms: w.forms } : {}),
        ...noteFields(w),
      });
    }
  }
  return out;
}

/** Words the student has met in lessons, most met first (the dictionary's start page). */
export async function myWords(s: Session): Promise<GlossEntry[]> {
  const words = await lessonWords(s);
  return [...words.values()].filter((w) => w.seen).sort((a, b) => (b.seen ?? 0) - (a.seen ?? 0));
}

/**
 * Looks a word up by how it is written (漢字 or かな), by romaji (ringo → りんご) or by English (apple). Lesson words
 * come with their picture, example and history; the rest from the level word list (N5–N1).
 */
export async function searchWords(s: Session, query: string): Promise<GlossEntry[]> {
  const q = clean(query).slice(0, 40);
  if (!q) return [];
  const latin = /[a-z]/i.test(q);
  const kana = latin ? toKana(q.toLowerCase(), true) : q;
  const japanese = latin ? (/[a-z]/i.test(kana) ? "" : kana) : q;
  const forms = [...new Set([japanese, hira(japanese)].filter(Boolean))];
  const ors = [
    ...forms.flatMap((f) => [`surface.ilike.${f}%`, `reading.ilike.${f}%`, `lemma.ilike.${f}%`]),
    ...(latin ? [`meaning_en.ilike.%${q}%`] : []),
  ];
  const [{ data }, lessons] = await Promise.all([
    s.supabase.from("vocab").select("surface, reading, lemma, pos, jlpt, meaning_en, frequency_rank").or(ors.join(",")).limit(120),
    lessonWords(s),
  ]);

  const english = new RegExp(`(^|[^a-z])${q.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`);
  const score = (label: string, reading: string, meaning: string) => {
    if (forms.includes(label) || forms.includes(hira(reading)) || forms.includes(reading)) return 0;
    if (forms.some((f) => label.startsWith(f) || reading.startsWith(f) || hira(reading).startsWith(f))) return 1;
    if (latin && english.test(meaning.toLowerCase())) return 2;
    return 3;
  };
  const found = new Map<string, { e: GlossEntry; score: number; freq: number }>();
  for (const [key, e] of lessons) {
    const sc = score(e.label, e.reading, e.meaning);
    if (sc < 3 || (latin && e.meaning.toLowerCase().includes(q.toLowerCase()))) found.set(key, { e, score: Math.min(sc, 2) - 0.5, freq: 0 });
  }
  for (const v of (data ?? []) as VocabRow[]) {
    const key = `${v.surface}|${v.reading}`;
    const lesson = lessons.get(key);
    const e: GlossEntry = lesson ?? {
      code: key,
      label: v.surface,
      reading: v.reading,
      meaning: v.meaning_en ?? "",
      ...(v.jlpt ? { level: `N${v.jlpt}` } : {}),
      ...(v.pos ? { pos: v.pos } : {}),
    };
    if (lesson && v.jlpt) e.level = `N${v.jlpt}`;
    const sc = score(v.surface, v.reading, v.meaning_en ?? "");
    const prev = found.get(key);
    if (!prev || prev.score > sc) found.set(key, { e, score: lesson ? Math.min(sc, prev?.score ?? sc) : sc, freq: v.frequency_rank ?? 99999 });
  }
  return [...found.values()]
    .sort((a, b) => a.score - b.score || a.freq - b.freq || a.e.label.length - b.e.label.length)
    .slice(0, 40)
    .map((x) => x.e);
}

export type QuizSource = "met" | "n5" | "n4" | "n3" | "n2" | "n1";
export const QUIZ_SOURCES: QuizSource[] = ["met", "n5", "n4", "n3", "n2", "n1"];

/** Words for a quiz: the ones met in lessons, or a random handful of one JLPT level's words. */
export async function loadQuizWords(s: Session, source: QuizSource): Promise<{ rank: string; words: GlossEntry[] }> {
  if (source === "met") {
    const words = await myWords(s);
    const rank = (words[0]?.level ?? "N5").toLowerCase();
    return { rank, words };
  }
  const jlpt = Number(source.slice(1));
  const { count } = await s.supabase.from("vocab").select("id", { count: "exact", head: true }).eq("jlpt", jlpt);
  const total = count ?? 0;
  const from = total > 80 ? Math.floor(Math.random() * (total - 80)) : 0;
  const [{ data }, lessons] = await Promise.all([
    s.supabase.from("vocab").select("surface, reading, meaning_en").eq("jlpt", jlpt).not("meaning_en", "is", null).order("id").range(from, from + 79),
    lessonWords(s),
  ]);
  const words = ((data ?? []) as { surface: string; reading: string; meaning_en: string }[]).map((v): GlossEntry => {
    const key = `${v.surface}|${v.reading}`;
    const lesson = lessons.get(key); // (a word taught in a lesson is asked with the meaning taught there)
    return { ...(lesson ?? {}), code: lesson?.code ?? key, label: v.surface, reading: v.reading, meaning: lesson?.meaning ?? v.meaning_en, level: `N${jlpt}` };
  });
  return { rank: source, words };
}

/** How many words each quiz can draw from (met words; each level's list). */
export async function quizCounts(s: Session): Promise<Record<QuizSource, number>> {
  const [met, ...levels] = await Promise.all([
    myWords(s).then((w) => w.length),
    ...[5, 4, 3, 2, 1].map((n) => s.supabase.from("vocab").select("id", { count: "exact", head: true }).eq("jlpt", n).then((r) => r.count ?? 0)),
  ]);
  return { met, n5: levels[0], n4: levels[1], n3: levels[2], n2: levels[3], n1: levels[4] };
}

export type GrammarEntry = BuiltPlace["grammar"][number] & { where: string; met: boolean };

/** The grammar points of every place with content, in syllabus order, each marked met when the student has seen it. */
export async function grammarPoints(s: Session): Promise<GrammarEntry[]> {
  const [{ data: rows }, { data: seen }] = await Promise.all([
    s.supabase.from("syllabus_content").select("content, syllabus_places!inner(seq, scene_en, syllabus_towns(name_en))"),
    allRows((from, to) => s.supabase.from("item_exposures").select("code, seen").eq("student_id", s.userId).gt("seen", 0).order("rank").order("code").range(from, to)),
  ]);
  type Row = { content: BuiltPlace; syllabus_places: { seq: number; scene_en: string; syllabus_towns: { name_en: string } | null } };
  const met = new Set((seen ?? []).map((x) => x.code));
  const out = new Map<string, GrammarEntry & { seq: number }>();
  for (const row of ((rows ?? []) as unknown as Row[]).sort((a, b) => a.syllabus_places.seq - b.syllabus_places.seq)) {
    const place = row.syllabus_places;
    const town = Array.isArray(place.syllabus_towns) ? place.syllabus_towns[0] : place.syllabus_towns;
    for (const g of row.content.grammar ?? [])
      if (!out.has(g.code)) out.set(g.code, { ...g, where: [town?.name_en, place.scene_en].filter(Boolean).join(" · "), met: met.has(g.code), seq: place.seq });
  }
  return [...out.values()];
}
