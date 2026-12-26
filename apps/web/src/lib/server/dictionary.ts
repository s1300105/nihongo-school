import "server-only";
import type { Session } from "@/lib/auth";
import { allRows } from "./rows";
import { allContent } from "./syllabus";
import { bestFirst, dictionaryForms, fit, type Search } from "@/lib/dictionary-search";
import type { GlossEntry } from "@/lib/glossary";
import { toKana } from "@/lib/lesson/kana";
import type { BuiltPlace } from "@/lib/syllabus/content";
import { noteFields } from "@/lib/syllabus/gloss";

type VocabRow = { surface: string; reading: string; lemma: string; pos: string | null; jlpt: number | null; meaning_en: string | null; frequency_rank: number | null };

const hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const clean = (s: string) => s.replace(/[,()%*\\"'`]/g, " ").trim();

/** The words of every place with content, keyed by "label|reading", with where they are taught. */
async function lessonWords(s: Session) {
  const [places, { data: seen }] = await Promise.all([
    allContent(s),
    allRows((from, to) => s.supabase.from("item_exposures").select("code, seen").eq("student_id", s.userId).order("rank").order("code").range(from, to)),
  ]);
  const met = new Map((seen ?? []).map((x) => [x.code, x.seen as number]));
  const out = new Map<string, GlossEntry>();
  for (const p of places) {
    for (const w of p.content.words ?? []) {
      out.set(`${w.label}|${w.reading}`, {
        code: w.code,
        label: w.label,
        reading: w.reading,
        meaning: w.meaning,
        ...(w.picture ? { picture: w.picture } : {}),
        ...(w.ja ? { example: { ja: w.ja, en: w.en } } : {}),
        level: p.rank.toUpperCase(),
        where: p.town,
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

/** How many of the level lists' words one search reads, of each kind. */
const READ = 120;

/**
 * Looks a word up by how it is written (漢字 or かな), in the form typed (食べます → 食べる), by romaji (ringo →
 * りんご) or by English (apple). Lesson words come with their picture, example and history; the rest from the level
 * word list (N5–N1). The order: lib/dictionary-search.ts, and lesson words first among equals.
 */
export async function searchWords(s: Session, query: string): Promise<GlossEntry[]> {
  const q = clean(query).slice(0, 40);
  if (!q) return [];
  const latin = /[a-z]/i.test(q);
  const kana = latin ? toKana(q.toLowerCase(), true) : q;
  const japanese = latin ? (/[a-z]/i.test(kana) ? "" : kana) : q;
  const written = [...new Set([japanese, hira(japanese)].filter(Boolean))];
  const search: Search = { written, from: [...new Set(written.flatMap(dictionaryForms))], english: latin ? q : null };

  const read = (from: (v: ReturnType<typeof vocab>) => ReturnType<typeof vocab>) => from(vocab()).order("frequency_rank", { nullsFirst: false }).limit(READ);
  const vocab = () => s.supabase.from("vocab").select("surface, reading, lemma, pos, jlpt, meaning_en, frequency_rank");
  // Whole words are read apart from the words that only start so, so that no list of others leaves them out.
  const whole = [...written, ...search.from].map((f) => `"${f}"`).join(",");
  const bare = q.toLowerCase().replace(/^to (?=.)/, "");
  const [lessons, ...lists] = await Promise.all([
    lessonWords(s),
    ...(written.length
      ? [
          read((v) => v.or(`surface.in.(${whole}),reading.in.(${whole}),lemma.in.(${whole})`)),
          read((v) => v.or(written.flatMap((f) => [`surface.ilike.${f}%`, `reading.ilike.${f}%`, `lemma.ilike.${f}%`]).join(","))),
        ]
      : []),
    // (\m, \M: a word's start and end. Every other sign is taken as it is.)
    ...(latin
      ? [
          read((v) => v.filter("meaning_en", "imatch", `\\m${bare.replace(/[^a-z0-9 ]/g, "\\$&")}\\M`)),
          read((v) => v.ilike("meaning_en", `%${bare}%`)),
        ]
      : []),
  ]);

  const found = new Map<string, { e: GlossEntry; fit: number; lesson: boolean; freq: number }>();
  const add = (key: string, e: GlossEntry, lesson: boolean, freq: number, meaning = e.meaning) => {
    const n = fit(search, { label: e.label, reading: e.reading, meaning });
    const prev = found.get(key);
    if (n !== null && (!prev || prev.fit > n)) found.set(key, { e, fit: n, lesson, freq });
  };
  for (const [key, e] of lessons) add(key, e, true, 0);
  for (const v of lists.flatMap((l) => (l.data ?? []) as VocabRow[])) {
    const key = `${v.surface}|${v.reading}`;
    const lesson = lessons.get(key);
    if (lesson && v.jlpt) lesson.level = `N${v.jlpt}`;
    const e: GlossEntry = lesson ?? {
      code: key,
      label: v.surface,
      reading: v.reading,
      meaning: v.meaning_en ?? "",
      ...(v.jlpt ? { level: `N${v.jlpt}` } : {}),
      ...(v.pos ? { pos: v.pos } : {}),
    };
    add(key, e, !!lesson, v.frequency_rank ?? 99999, v.meaning_en ?? "");
  }
  return bestFirst([...found.values()], (a, b) => Number(b.lesson) - Number(a.lesson) || a.freq - b.freq || a.e.label.length - b.e.label.length)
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

export type GrammarEntry = BuiltPlace["grammar"][number] & { where: string; rank: string; met: boolean };

/** The grammar points of every place with content, in syllabus order, each marked met when the student has seen it. */
export async function grammarPoints(s: Session): Promise<GrammarEntry[]> {
  const [places, { data: seen }] = await Promise.all([
    allContent(s),
    allRows((from, to) => s.supabase.from("item_exposures").select("code, seen").eq("student_id", s.userId).gt("seen", 0).order("rank").order("code").range(from, to)),
  ]);
  const met = new Set((seen ?? []).map((x) => x.code));
  const out = new Map<string, GrammarEntry>();
  for (const p of places) {
    for (const g of p.content.grammar ?? [])
      if (!out.has(g.code)) out.set(g.code, { ...g, where: p.town, rank: p.rank, met: met.has(g.code) });
  }
  return [...out.values()];
}
