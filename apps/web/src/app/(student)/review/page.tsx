import { GraduationCap, Layers, MessageSquareText, PenLine, SpellCheck, TextCursorInput, ThumbsUp } from "lucide-react";
import Link from "next/link";
import type { Session } from "@/lib/auth";
import { buttonClass, Empty, inputClass, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import type { PathLesson } from "@/lib/path";
import { loadPath } from "@/lib/server/path";
import { loadRankProgress } from "@/lib/server/rank";
import { drillOpen, pickToday } from "@/lib/review-queue";
import { adminClient } from "@/lib/server/admin";
import { loadThisWeek } from "@/lib/student";
import { isWeekend } from "@/lib/week";
import { submitDiary } from "./actions";
import { DrillForm } from "./drill-form";
import { LessonNode, unitColor } from "../roadmap/path-view";
import { Diff, sensei, TYPE_LABEL } from "./correction";
import { ReviewSession } from "./review-session";
import { sourceOf } from "./sources";

const CARD_FIELDS =
  "id, kind, front, back, fsrs, due_at, set_id, mistake_id, expression_position, picked_by, picked_at, pick_note, sets(code, title, unit_id, unit_lesson)";
type SetInfo = { code: string; title: string; unit_id: string | null; unit_lesson: number | null } | null;
type CardRow = {
  id: string;
  kind: string;
  front: string;
  back: string;
  fsrs: Record<string, unknown> | null;
  set_id: string | null;
  mistake_id: string | null;
  expression_position: number | null;
  picked_by: string | null;
  picked_at: string | null;
  pick_note: string | null;
  sets: unknown;
};

/** Cards as the review session shows them: audio, where each came from, and its lesson number on the path. */
async function toSession(s: Session, rows: CardRow[], rank: string) {
  const paths = rows
    .filter((c) => c.kind === "expression" && c.expression_position)
    .map((c) => `${(c.sets as SetInfo)?.code}/expr-${c.expression_position}.mp3`);
  const audio: Record<string, string> = {};
  if (paths.length) {
    const { data } = await adminClient().storage.from("set-audio").createSignedUrls(paths, 3600);
    data?.forEach((d, i) => d.signedUrl && (audio[paths[i]] = d.signedUrl));
  }
  // Mistakes as the teacher approved them (live: a later edit by the teacher shows here), and the
  // expressions' example sentences.
  const mistakeCards = rows.filter((c) => c.mistake_id).map((c) => c.id);
  const exprSets = [...new Set(rows.filter((c) => c.kind === "expression" && c.set_id).map((c) => c.set_id as string))];
  const [{ data: details }, { data: units }, { data: exprs }] = await Promise.all([
    mistakeCards.length ? s.supabase.rpc("review_card_details", { p_cards: mistakeCards }) : Promise.resolve({ data: [] }),
    s.supabase.from("units").select("id, position, lessons").eq("rank", rank).order("position"),
    exprSets.length
      ? s.supabase.from("set_expressions").select("set_id, position, expression, reading, meaning_en, example_ja, example_en").in("set_id", exprSets)
      : Promise.resolve({ data: [] }),
  ]);
  type Detail = { card_id: string; source: string; said: string; correct: string; type: string; note_en: string; teacher_added: boolean; checked_by: string | null; made_at: string };
  const detail = new Map(((details ?? []) as Detail[]).map((d) => [d.card_id, d]));
  type Expr = { set_id: string; position: number; expression: string; reading: string; meaning_en: string; example_ja: string; example_en: string };
  const expr = new Map(((exprs ?? []) as Expr[]).map((x) => [`${x.set_id}:${x.position}`, x]));
  const offset = new Map<string, number>();
  let before = 0;
  for (const u of units ?? []) {
    offset.set(u.id as string, before);
    before += u.lessons as number;
  }
  return rows.map((c) => {
    const set = c.sets as SetInfo;
    return {
      id: c.id,
      kind: c.kind,
      front: c.front,
      back: c.back,
      reps: Number(c.fsrs?.reps ?? 0),
      audio: audio[`${set?.code}/expr-${c.expression_position}.mp3`],
      source: sourceOf(c.kind, detail.get(c.id)?.source, !!c.picked_by),
      note: c.picked_by ? c.pick_note : null,
      mistake: (() => {
        const d = detail.get(c.id);
        return d ? { said: d.said, correct: d.correct, type: d.type, note: d.note_en, by: d.checked_by, at: d.made_at, teacherAdded: d.teacher_added } : null;
      })(),
      expr: (() => {
        const x = c.kind === "expression" ? expr.get(`${c.set_id}:${c.expression_position}`) : undefined;
        return x ? { expression: x.expression, reading: x.reading, meaning: x.meaning_en, exampleJa: x.example_ja, exampleEn: x.example_en } : null;
      })(),
      setTitle: set?.title ?? null,
      lessonNo: set?.unit_id && offset.has(set.unit_id) && set.unit_lesson ? offset.get(set.unit_id)! + set.unit_lesson : null,
    };
  });
}

type Mode = "cards" | "fixes" | "fix" | "cloze" | "diary";
type Correction = { corrected_text: string; corrections: { said: string; correct: string; note_en: string }[]; good_points_en?: string[] };

/**
 * One review area. The main part shows the lesson done last (or the set picked below); buttons switch
 * between its cards, its drills and the diary, and between sets, instead of stacking them down the page.
 */
export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ lesson?: string; mode?: string }> }) {
  const sp = await searchParams;
  const s = await requireSession();
  const w = await loadThisWeek(s);
  const rank = w.student?.level ?? "n5";
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const progress = await loadRankProgress(s);
  const [units, { data: mine }, { data: dueRows }, { data: todays }, { data: drills }, { data: diary }] = await Promise.all([
    loadPath(s, { rank, tz: w.tz, currentWeek: w.week, since: progress?.since ?? null }),
    s.supabase.from("cards").select("set_id, due_at").eq("student_id", s.userId).not("set_id", "is", null).limit(5000),
    s.supabase.from("cards").select(CARD_FIELDS).lte("due_at", now.toISOString()).order("due_at").limit(200),
    s.supabase.from("card_reviews").select("card_id").gte("reviewed_at", startOfDay.toISOString()),
    s.supabase.from("drills").select("id, kind, items, available_from, set_id").is("completed_at", null),
    s.supabase.from("diary_entries").select("id, text, correction, created_at").order("created_at", { ascending: false }).limit(3),
  ]);

  // Cards per set, and the lessons of the path that have any, in path order.
  const count = new Map<string, { total: number; due: number }>();
  for (const c of mine ?? []) {
    const v = count.get(c.set_id as string) ?? { total: 0, due: 0 };
    v.total++;
    if (new Date(c.due_at as string) <= now) v.due++;
    count.set(c.set_id as string, v);
  }
  const lessons = units.flatMap((u) => u.items.map((x) => ({ x, u }))).filter(({ x }) => x.set && count.has(x.set.id));
  // The lesson done last: the latest week that has started, preferring one the student has worked on.
  const past = lessons.filter(({ x }) => x.week && x.week <= w.week).sort((a, b) => b.x.week!.localeCompare(a.x.week!));
  const last = past.find(({ x }) => x.doneCount > 0) ?? past[0] ?? lessons.at(-1);
  const dueToday = pickToday((dueRows ?? []) as (CardRow & { due_at: string; picked_at: string | null })[], now, (todays ?? []).length, 0);

  const chosen = sp.lesson === "due" ? null : (lessons.find(({ x }) => x.set!.code === sp.lesson) ?? last ?? null);
  const showDue = !chosen;
  const { data: setRows } = chosen
    ? await s.supabase.from("cards").select(CARD_FIELDS).eq("student_id", s.userId).eq("set_id", chosen.x.set!.id).order("due_at").limit(60)
    : { data: null };
  // Within a lesson: the teacher's picks first, then what is due, then the rest.
  const rows = showDue
    ? dueToday
    : ((setRows ?? []) as (CardRow & { due_at: string })[]).sort(
        (a, b) => (b.picked_at ?? "").localeCompare(a.picked_at ?? "") || a.due_at.localeCompare(b.due_at),
      );
  const session = await toSession(s, rows, rank);

  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: w.tz }).format(now);
  const open = (drills ?? []).filter((d) => drillOpen(d.available_from, todayStr) && (showDue || d.set_id === chosen!.x.set!.id));
  const fix = open.find((d) => d.kind === "fix");
  // The teacher's corrections in this set's lessons, as the teacher approved them.
  const fixes = session.filter((c) => c.mistake);
  const cloze = open.find((d) => d.kind === "cloze");
  const weekend = isWeekend(now, w.tz);
  const hasDiary = weekend || (diary ?? []).length > 0;
  const modes: { id: Mode; label: string; icon: typeof Layers; n?: number }[] = [
    { id: "cards", label: "Cards", icon: Layers, n: session.length },
    ...(fixes.length ? [{ id: "fixes" as const, label: "Corrections", icon: MessageSquareText, n: fixes.length }] : []),
    ...(fix ? [{ id: "fix" as const, label: "Fix", icon: SpellCheck }] : []),
    ...(cloze ? [{ id: "cloze" as const, label: "Fill in", icon: TextCursorInput }] : []),
    ...(hasDiary ? [{ id: "diary" as const, label: "Diary", icon: PenLine }] : []),
  ];
  const mode: Mode = modes.some((m) => m.id === sp.mode) ? (sp.mode as Mode) : "cards";
  const here = showDue ? "due" : chosen!.x.set!.code;
  const href = (lesson: string, m: Mode = "cards") => `/review?lesson=${lesson}${m === "cards" ? "" : `&mode=${m}`}`;

  return (
    <>
      <PageHeader title="Review" />
      <section className="overflow-hidden rounded-[var(--radius-card)] border border-stone-200/80 bg-white shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {showDue ? (
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand text-white shadow-[0_6px_0_#9a3412]">
                <Layers className="size-5" aria-hidden />
              </span>
            ) : (
              <LessonNode x={chosen!.x} color={unitColor(chosen!.u)} size="sm" />
            )}
            <div className="min-w-0">
              <p className="text-sm text-stone-500">{showDue ? "Due today" : `Lesson ${chosen!.x.number}`}</p>
              <h2 className="truncate text-lg font-bold tracking-tight">{showDue ? `${session.length} cards` : chosen!.x.set!.title}</h2>
            </div>
          </div>
          <nav className="inline-flex rounded-xl border border-stone-200 bg-stone-100/70 p-1 text-sm" aria-label="What to review">
            {modes.map((m) => (
              <Link
                key={m.id}
                href={href(here, m.id)}
                scroll={false}
                aria-current={m.id === mode ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${m.id === mode ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
              >
                <m.icon className="size-4" aria-hidden /> {m.label}
                {m.n !== undefined ? <span className="tabular-nums text-stone-400">{m.n}</span> : null}
              </Link>
            ))}
          </nav>
        </div>

        <div className="border-t border-stone-100 p-5 sm:p-6">
          {mode === "cards" ? (
            session.length ? (
              <ReviewSession key={here} introLevel={rank === "n5"} cards={session} showSet={showDue} />
            ) : (
              <Empty>Nothing due. Pick a lesson below.</Empty>
            )
          ) : mode === "fixes" ? (
            <Corrections cards={fixes} />
          ) : mode === "fix" && fix ? (
            <DrillForm id={fix.id} kind={fix.kind} items={fix.items} />
          ) : mode === "cloze" && cloze ? (
            <DrillForm id={cloze.id} kind={cloze.kind} items={cloze.items} />
          ) : (
            <Diary weekend={weekend} setId={w.set?.id ?? ""} entries={(diary ?? []) as { id: string; text: string; correction: Correction | null }[]} />
          )}
        </div>

        <nav className="border-t border-stone-100 bg-stone-50/70 px-3 py-3 sm:px-4" aria-label="Choose a set">
          <ol className="flex gap-1 overflow-x-auto pb-1">
            <li>
              <Link
                href={href("due")}
                scroll={false}
                aria-current={showDue ? "page" : undefined}
                className={`relative flex w-16 flex-col items-center gap-1 rounded-xl px-1 py-2 ${showDue ? "bg-white shadow-sm ring-1 ring-stone-200" : "hover:bg-white/70"}`}
              >
                <span className="flex size-11 items-center justify-center rounded-full bg-brand text-white">
                  <Layers className="size-5" aria-hidden />
                </span>
                <span className="text-xs font-semibold text-stone-700">Due</span>
                {dueToday.length ? <Badge n={dueToday.length} /> : null}
              </Link>
            </li>
            {lessons.map(({ x, u }) => {
              const c = count.get(x.set!.id)!;
              const on = !showDue && chosen!.x.key === x.key;
              return (
                <li key={x.key}>
                  <Link
                    href={href(x.set!.code)}
                    scroll={false}
                    title={x.set!.title}
                    aria-current={on ? "page" : undefined}
                    className={`relative flex w-16 flex-col items-center gap-1 rounded-xl px-1 py-2 ${on ? "bg-white shadow-sm ring-1 ring-stone-200" : "hover:bg-white/70"}`}
                  >
                    <LessonNode x={x} color={unitColor(u)} size="sm" />
                    <span className="text-xs font-semibold text-stone-700">{x.number}</span>
                    {c.due ? <Badge n={c.due} /> : null}
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
      </section>
    </>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <span className="absolute top-1 right-1 min-w-5 rounded-full bg-brand px-1 text-center text-[11px] leading-5 font-bold text-white">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function Diary({ weekend, setId, entries }: { weekend: boolean; setId: string; entries: { id: string; text: string; correction: Correction | null }[] }) {
  return (
    <div className="space-y-4">
      {weekend ? (
        <form action={submitDiary} className="space-y-3">
          <input type="hidden" name="setId" value={setId} />
          <textarea name="text" rows={3} lang="ja" className={`${inputClass} jp`} placeholder="3 sentences, with 3 of this week's expressions" />
          <button className={buttonClass}>Send for correction</button>
        </form>
      ) : null}
      <ul className="space-y-3">
        {entries.map((d) => (
          <li key={d.id} className="jp rounded-xl bg-stone-50 p-4 text-sm">
            {d.correction ? (
              <>
                <p className="font-medium text-emerald-900">{d.correction.corrected_text}</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {d.correction.corrections.map((c, i) => (
                    <li key={i} title={c.note_en} className="rounded-lg bg-white px-2 py-1 ring-1 ring-stone-200">
                      <span className="text-rose-700 line-through decoration-rose-300">{c.said}</span> → <span className="text-emerald-800">{c.correct}</span>
                    </li>
                  ))}
                </ul>
                {d.correction.good_points_en?.length ? (
                  <p className="mt-2 flex items-start gap-1.5 text-emerald-700">
                    <ThumbsUp className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {d.correction.good_points_en[0]}
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <p>{d.text}</p>
                <p className="mt-1 text-stone-500">Correction coming…</p>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Everything the teacher corrected, side by side: what you said, the correction, the teacher's note. */
function Corrections({ cards }: { cards: { id: string; mistake?: { said: string; correct: string; type: string; note: string; by: string | null } | null }[] }) {
  return (
    <ul className="divide-y divide-stone-100">
      {cards.map(({ id, mistake: m }) =>
        m ? (
          <li key={id} className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[1fr_1fr]">
            <div className="jp text-lg">
              <span className="mb-1 block font-sans text-xs font-medium text-stone-500">You said</span>
              <Diff from={m.said} to={m.correct} side="from" />
            </div>
            <div>
              <span className="mb-1 flex items-center gap-1.5 text-xs font-medium text-brand-strong">
                <GraduationCap className="size-3.5" aria-hidden /> {sensei(m.by)}
                <span className="ml-1 rounded-full bg-stone-100 px-2 py-0.5 font-normal text-stone-600">{TYPE_LABEL[m.type] ?? m.type}</span>
              </span>
              <p className="jp text-lg">
                <Diff from={m.said} to={m.correct} side="to" />
              </p>
              {m.note ? <p className="mt-1 text-sm text-stone-600">{m.note}</p> : null}
            </div>
          </li>
        ) : null,
      )}
    </ul>
  );
}
