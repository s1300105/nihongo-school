import { ArrowLeft, ThumbsUp } from "lucide-react";
import Link from "next/link";
import type { Session } from "@/lib/auth";
import { buttonClass, Card, Empty, inputClass, PageHeader, Tabs } from "@/components/ui";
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
import { ReviewSession } from "./review-session";
import { SOURCE_ICON, SOURCE_TONE, SourceChip } from "./source-chip";
import { SOURCE_LABEL, SOURCES, sourceOf } from "./sources";

const CARD_FIELDS =
  "id, kind, front, back, fsrs, due_at, set_id, mistake_id, expression_position, picked_by, picked_at, pick_note, sets(code, title, unit_id, unit_lesson)";
type SetInfo = { code: string; title: string; unit_id: string | null; unit_lesson: number | null } | null;
type CardRow = {
  id: string;
  kind: string;
  front: string;
  back: string;
  fsrs: Record<string, unknown> | null;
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
  const mistakeIds = rows.map((c) => c.mistake_id).filter((x): x is string => !!x);
  const [{ data: mistakeRows }, { data: units }] = await Promise.all([
    mistakeIds.length ? s.supabase.from("mistakes").select("id, source").in("id", mistakeIds) : Promise.resolve({ data: [] as { id: string; source: string }[] }),
    s.supabase.from("units").select("id, position, lessons").eq("rank", rank).order("position"),
  ]);
  const mistakeSource = new Map((mistakeRows ?? []).map((m) => [m.id as string, m.source as string]));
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
      source: sourceOf(c.kind, c.mistake_id ? mistakeSource.get(c.mistake_id) : null, !!c.picked_by),
      note: c.picked_by ? c.pick_note : null,
      setTitle: set?.title ?? null,
      lessonNo: set?.unit_id && offset.has(set.unit_id) && set.unit_lesson ? offset.get(set.unit_id)! + set.unit_lesson : null,
    };
  });
}

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ view?: string; lesson?: string }> }) {
  const sp = await searchParams;
  const s = await requireSession();
  const w = await loadThisWeek(s);
  const rank = w.student?.level ?? "n5";
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const [{ data: cards }, { data: todays }] = await Promise.all([
    s.supabase.from("cards").select(CARD_FIELDS).lte("due_at", now.toISOString()).order("due_at").limit(200),
    s.supabase.from("card_reviews").select("card_id, rating").gte("reviewed_at", startOfDay.toISOString()),
  ]);
  const reviewedIds = new Set((todays ?? []).map((r) => r.card_id));
  const today = pickToday((cards ?? []) as (CardRow & { due_at: string })[], now, reviewedIds.size, 0);
  const tabs = (
    <Tabs
      items={[
        { id: "today", label: `Today · ${today.length}`, href: "/review" },
        { id: "lessons", label: "By lesson", href: "/review?view=lessons" },
      ]}
      current={sp.lesson || sp.view === "lessons" ? "lessons" : "today"}
    />
  );

  if (sp.lesson) return <LessonReview s={s} code={sp.lesson} rank={rank} tabs={tabs} />;
  if (sp.view === "lessons") return <LessonPicker s={s} rank={rank} tz={w.tz} week={w.week} tabs={tabs} />;

  const session = await toSession(s, today, rank);
  const bySource = SOURCES.map((k) => ({ k, n: session.filter((c) => c.source === k).length }));
  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: w.tz }).format(now);
  const { data: drills } = await s.supabase.from("drills").select("id, kind, items, available_from, completed_at, score, sets(title)").is("completed_at", null);
  const openDrills = (drills ?? []).filter((d) => drillOpen(d.available_from, todayStr));
  const weekend = isWeekend(now, w.tz);
  const { data: diary } = await s.supabase
    .from("diary_entries")
    .select("id, text, correction, created_at")
    .order("created_at", { ascending: false })
    .limit(3);

  return (
    <>
      <PageHeader title="Review" actions={tabs} />
      <Card title={`Today · ${session.length} cards`}>
        {session.length === 0 ? (
          <Empty>
            No cards due right now.{" "}
            <Link href="/review?view=lessons" className="link">
              Review a lesson
            </Link>
          </Empty>
        ) : (
          <div className="space-y-6">
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Where today's cards come from">
              {bySource.map(({ k, n }) => {
                const Icon = SOURCE_ICON[k];
                return (
                  <li key={k} className={`flex items-center gap-3 rounded-xl border border-stone-100 p-3 ${n ? "bg-white" : "bg-stone-50/60 opacity-50"}`}>
                    <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${SOURCE_TONE[k]}`}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-xl leading-6 font-bold">{n}</span>
                      <span className="block text-xs text-stone-500">{SOURCE_LABEL[k]}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <ReviewSession introLevel={rank === "n5"} cards={session} />
          </div>
        )}
      </Card>
      {openDrills.map((d) => (
        <Card
          key={d.id}
          title={d.kind === "fix" ? "Fix your sentences" : "Fill in the blank"}
          action={<SourceChip source="lesson" detail={(d.sets as unknown as { title: string } | null)?.title} />}
        >
          <DrillForm id={d.id} kind={d.kind} items={d.items} />
        </Card>
      ))}
      {weekend || (diary ?? []).length ? (
        <Card title="Weekend diary" action={<SourceChip source="diary" />}>
          {weekend ? (
            <form action={submitDiary} className="space-y-3">
              <input type="hidden" name="setId" value={w.set?.id ?? ""} />
              <textarea name="text" rows={3} lang="ja" className={`${inputClass} jp`} placeholder="3 sentences, with 3 of this week's expressions" />
              <button className={buttonClass}>Send for correction</button>
            </form>
          ) : null}
          <ul className="mt-4 space-y-3">
            {(diary ?? []).map((d) => (
              <li key={d.id} className="jp rounded-xl bg-stone-50 p-4 text-sm">
                {d.correction ? (
                  <>
                    <p className="font-medium text-emerald-900">{d.correction.corrected_text}</p>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {d.correction.corrections.map((c: { said: string; correct: string; note_en: string }, i: number) => (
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
        </Card>
      ) : null}
    </>
  );
}

/** Every lesson of the path that has cards, unit by unit, to pick one and review all its cards. */
async function LessonPicker({ s, rank, tz, week, tabs }: { s: Session; rank: string; tz: string; week: string; tabs: React.ReactNode }) {
  const progress = await loadRankProgress(s);
  const [units, { data: mine }] = await Promise.all([
    loadPath(s, { rank, tz, currentWeek: week, since: progress?.since ?? null }),
    s.supabase.from("cards").select("set_id, due_at").eq("student_id", s.userId).not("set_id", "is", null).limit(5000),
  ]);
  const now = Date.now();
  const count = new Map<string, { total: number; due: number }>();
  for (const c of mine ?? []) {
    const v = count.get(c.set_id as string) ?? { total: 0, due: 0 };
    v.total++;
    if (new Date(c.due_at as string).getTime() <= now) v.due++;
    count.set(c.set_id as string, v);
  }
  const withCards = units.map((u) => ({ u, items: u.items.filter((x) => x.set && count.has(x.set.id)) })).filter((g) => g.items.length);

  return (
    <>
      <PageHeader title="Review" actions={tabs} />
      {withCards.length ? (
        withCards.map(({ u, items }) => (
          <Card key={u.id} title={u.extra ? "More sets" : `Unit ${u.position} · ${u.title}`}>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((x) => (
                <li key={x.key}>
                  <LessonTile x={x} color={unitColor(u)} c={count.get(x.set!.id)!} />
                </li>
              ))}
            </ul>
          </Card>
        ))
      ) : (
        <Card>
          <Empty>Your lessons appear here once you have cards from them.</Empty>
        </Card>
      )}
    </>
  );
}

function LessonTile({ x, color, c }: { x: PathLesson; color: ReturnType<typeof unitColor>; c: { total: number; due: number } }) {
  return (
    <Link
      href={`/review?lesson=${x.set!.code}`}
      className="flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-white p-3 pr-4 transition hover:border-stone-300 hover:shadow-[var(--shadow-lift)]"
    >
      <LessonNode x={x} color={color} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-stone-500">Lesson {x.number}</span>
        <span className="block truncate font-medium text-stone-900">{x.set!.title}</span>
      </span>
      <span className="text-right">
        <span className="block text-lg leading-5 font-bold">{c.total}</span>
        <span className={`block text-[11px] ${c.due ? "font-semibold text-brand-strong" : "text-stone-400"}`}>{c.due ? `${c.due} due` : "cards"}</span>
      </span>
    </Link>
  );
}

/** All the cards of one lesson, due ones first. */
async function LessonReview({ s, code, rank, tabs }: { s: Session; code: string; rank: string; tabs: React.ReactNode }) {
  const { data: set } = await s.supabase.from("sets").select("id, code, title").eq("code", code).maybeSingle();
  const { data: rows } = set
    ? await s.supabase.from("cards").select(CARD_FIELDS).eq("student_id", s.userId).eq("set_id", set.id).order("due_at").limit(60)
    : { data: [] };
  const session = await toSession(s, (rows ?? []) as CardRow[], rank);
  const lessonNo = session[0]?.lessonNo;
  return (
    <>
      <PageHeader title="Review" actions={tabs} />
      <Link href="/review?view=lessons" className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800">
        <ArrowLeft className="size-4" aria-hidden /> All lessons
      </Link>
      <Card title={set ? `${lessonNo ? `Lesson ${lessonNo} · ` : ""}${set.title}` : "Lesson not found"} description={set ? `${session.length} cards` : undefined}>
        {session.length ? <ReviewSession introLevel={rank === "n5"} cards={session} /> : <Empty>No cards from this lesson yet.</Empty>}
      </Card>
    </>
  );
}
