import { ArrowLeft, BookOpenCheck, SpellCheck, TextCursorInput, Video } from "lucide-react";
import Link from "next/link";
import { Empty, PageHeader } from "@/components/ui";
import type { Session } from "@/lib/auth";
import { drillOpen } from "@/lib/review-queue";
import { fallbackPack, type SetExpression } from "@/lib/review-pack";
import { loadPath } from "@/lib/server/path";
import { fmtLive, unitColor } from "../roadmap/path-view";
import { DrillForm } from "./drill-form";
import { LessonReview, type Mistake, type Phrase, type TeacherCard } from "./lesson-review";

type Mode = "review" | "fix" | "cloze";
type CardRow = { id: string; kind: string; set_id: string | null; expression_position: number | null; front: string; back: string; picked_by: string | null; pick_note: string | null };
type Detail = { card_id: string; said: string; correct: string; type: string; note_en: string; checked_by: string | null; made_at: string };
type LiveRow = { lesson_id: string; unit_id: string | null; starts_at: string; teacher_name: string | null; attended: boolean };

/**
 * The review of a Live: what the teacher picked (phrases first), the mistakes the teacher corrected, and a
 * quiz on those phrases, in the same pages as a lesson's review. The teacher's drills open as Fix / Fill in.
 */
export async function LiveReview({ s, tz, lessonId, mode: asked }: { s: Session; tz: string; lessonId: string; mode?: string }) {
  const { data: lives } = await s.supabase.rpc("my_lives");
  const live = ((lives ?? []) as LiveRow[]).find((l) => l.lesson_id === lessonId && l.unit_id);
  const { data: unit } = live ? await s.supabase.from("units").select("id, rank, position, title").eq("id", live.unit_id!).maybeSingle() : { data: null };
  if (!live || !unit) {
    return (
      <>
        <PageHeader title="Review" />
        <Empty icon={BookOpenCheck}>This Live has no review.</Empty>
      </>
    );
  }
  const [path, { data: sets }, { data: cardRows }, { data: drills }] = await Promise.all([
    loadPath(s, { rank: unit.rank as string }),
    s.supabase.from("sets").select("id, unit_lesson").eq("unit_id", unit.id).eq("status", "published").order("unit_lesson"),
    s.supabase.from("cards").select("id, kind, set_id, expression_position, front, back, picked_by, pick_note").eq("student_id", s.userId).eq("lesson_id", lessonId),
    s.supabase.from("drills").select("id, kind, items, available_from").eq("lesson_id", lessonId).is("completed_at", null),
  ]);
  const setIds = (sets ?? []).map((x) => x.id as string);
  const cards = (cardRows ?? []) as CardRow[];
  const mistakeIds = cards.filter((c) => c.kind === "mistake").map((c) => c.id);
  const [{ data: exprs }, { data: details }, { data: ownCards }] = await Promise.all([
    setIds.length
      ? s.supabase.from("set_expressions").select("set_id, position, expression, reading, meaning_en, example_ja, example_en").in("set_id", setIds)
      : Promise.resolve({ data: [] }),
    mistakeIds.length ? s.supabase.rpc("review_card_details", { p_cards: mistakeIds }) : Promise.resolve({ data: [] }),
    setIds.length
      ? s.supabase.from("cards").select("id, set_id, expression_position").eq("student_id", s.userId).eq("kind", "expression").in("set_id", setIds)
      : Promise.resolve({ data: [] }),
  ]);

  // Phrases: the teacher's picks, then the unit's phrases one per lesson in turn, eight at most. They are
  // numbered afresh, as they come from several sets.
  const order = new Map(setIds.map((id, i) => [id, i]));
  const all = ((exprs ?? []) as (SetExpression & { set_id: string })[]).sort(
    (a, b) => a.position - b.position || (order.get(a.set_id) ?? 0) - (order.get(b.set_id) ?? 0),
  );
  const picked = cards.filter((c) => c.kind === "expression" && c.picked_by);
  const isPicked = (e: { set_id: string; position: number }) => picked.find((c) => c.set_id === e.set_id && c.expression_position === e.position);
  const chosen = [...all.filter((e) => isPicked(e)), ...all.filter((e) => !isPicked(e))].slice(0, Math.max(8, picked.length));
  const cardOf = new Map(((ownCards ?? []) as { id: string; set_id: string; expression_position: number }[]).map((c) => [`${c.set_id}:${c.expression_position}`, c.id]));
  const phrases: Phrase[] = chosen.map((e, i) => {
    const pick = isPicked(e);
    return { ...e, position: i + 1, cardId: pick?.id ?? cardOf.get(`${e.set_id}:${e.position}`), picked: !!pick, pick: pick?.pick_note ?? null };
  });
  const mistakes: Mistake[] = ((details ?? []) as Detail[]).map((d) => ({
    cardId: d.card_id,
    said: d.said,
    correct: d.correct,
    type: d.type,
    note: d.note_en,
    by: d.checked_by ?? live.teacher_name,
    at: d.made_at,
  }));
  const teacherCards: TeacherCard[] = cards.filter((c) => c.kind === "note").map((c) => ({ cardId: c.id, front: c.front, back: c.back, note: c.pick_note }));

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
  const open = (drills ?? []).filter((d) => drillOpen(d.available_from as string, today));
  const fix = open.find((d) => d.kind === "fix");
  const cloze = open.find((d) => d.kind === "cloze");
  const modes: { id: Mode; label: string; icon: typeof Video }[] = [
    { id: "review", label: "Review", icon: BookOpenCheck },
    ...(fix ? [{ id: "fix" as const, label: "Fix", icon: SpellCheck }] : []),
    ...(cloze ? [{ id: "cloze" as const, label: "Fill in", icon: TextCursorInput }] : []),
  ];
  const mode: Mode = modes.some((m) => m.id === asked) ? (asked as Mode) : "review";
  const pathUnit = path.find((u) => u.id === unit.id);
  const color = unitColor({ index: pathUnit?.index ?? 0 });

  return (
    <>
      <PageHeader title="Review" />
      <section className="overflow-hidden rounded-[var(--radius-card)] border border-stone-200/80 bg-white shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl text-white ${color.node}`}>
              <Video className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm text-stone-500">
                Unit {unit.position} Live · {fmtLive(live.starts_at, tz)}
              </p>
              <h2 className="truncate text-lg font-bold tracking-tight">{unit.title as string}</h2>
            </div>
          </div>
          {modes.length > 1 ? (
            <nav className="inline-flex rounded-xl border border-stone-200 bg-stone-100/70 p-1 text-sm" aria-label="What to do">
              {modes.map((m) => (
                <Link
                  key={m.id}
                  href={`/review?live=${lessonId}${m.id === "review" ? "" : `&mode=${m.id}`}`}
                  scroll={false}
                  aria-current={m.id === mode ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${m.id === mode ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
                >
                  <m.icon className="size-4" aria-hidden /> {m.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
        <div className="border-t border-stone-100 p-5 sm:p-6">
          {mode === "fix" && fix ? (
            <DrillForm id={fix.id as string} kind={fix.kind as string} items={fix.items} />
          ) : mode === "cloze" && cloze ? (
            <DrillForm id={cloze.id as string} kind={cloze.kind as string} items={cloze.items} />
          ) : (
            <LessonReview key={lessonId} phrases={phrases} grammar={null} drills={[]} quiz={fallbackPack(phrases).quiz} mistakes={mistakes} teacherCards={teacherCards} />
          )}
        </div>
      </section>
      <Link href="/review" className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-stone-800">
        <ArrowLeft className="size-4" aria-hidden /> Lessons
      </Link>
    </>
  );
}
