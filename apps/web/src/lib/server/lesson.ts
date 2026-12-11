import "server-only";
import type { Session } from "@/lib/auth";
import type { Line, LessonSource, Phrase, Sentence, Tip } from "@/lib/lesson/build";
import { toTiles } from "@/lib/lesson/tiles";
import { loadSet } from "@/lib/sets";
import { tokenize } from "./tokenizer";

type Recall = { en: string; ja: string; expression_position?: number | null; accepted?: string[] };
type BodyLine = { speaker?: string; name?: string; ja: string; en?: string };

/** A published set, as the lesson builder needs it: phrases, the dialogue, sentences cut into tiles, the tip. */
export async function loadLessonSource(s: Session, code: string) {
  const bundle = await loadSet(s, code);
  if (!bundle || bundle.set.status !== "published" || !bundle.content) return null;
  const phrases: Phrase[] = bundle.expressions.map((e) => ({
    position: e.position,
    expression: e.expression,
    reading: e.reading,
    meaning: e.meaning_en,
    exampleJa: e.example_ja,
    exampleEn: e.example_en,
  }));
  const body = (bundle.content.body ?? {}) as { lines?: BodyLine[] };
  const firstSpeaker = body.lines?.[0]?.speaker;
  const lines: Line[] = (body.lines ?? [])
    .filter((l) => l.ja && l.en)
    .map((l) => ({ name: l.name || l.speaker || "", side: l.speaker === firstSpeaker ? "b" : "a", ja: l.ja, en: l.en! }));
  const recall = ((bundle.content.practice as { recall?: Recall[] } | null)?.recall ?? []).filter((r) => r.ja && r.en);
  const sentences: Sentence[] = await Promise.all(
    recall.map(async (r) => ({
      en: r.en,
      ja: r.ja,
      tiles: toTiles(await tokenize(r.ja)),
      accepted: r.accepted ?? [],
      position: r.expression_position ?? null,
    })),
  );
  const g = bundle.grammar as { pattern?: string; explanation_en?: string; examples?: { ja: string; en: string }[] } | null;
  const tip: Tip | null = g?.pattern ? { pattern: g.pattern, explanation: g.explanation_en ?? "", examples: (g.examples ?? []).slice(0, 2) } : null;
  const source: LessonSource = { phrases, lines, sentences: sentences.filter((x) => x.tiles.length >= 2), tip };
  return { set: bundle.set as { id: string; code: string; title: string; unit_id: string | null }, source };
}
