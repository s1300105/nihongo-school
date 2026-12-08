import { ThumbsUp } from "lucide-react";
import { buttonClass, Card, Empty, inputClass, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { drillOpen, pickToday } from "@/lib/review-queue";
import { adminClient } from "@/lib/server/admin";
import { loadThisWeek } from "@/lib/student";
import { isWeekend } from "@/lib/week";
import { submitDiary } from "./actions";
import { DrillForm } from "./drill-form";
import { ReviewSession } from "./review-session";
import { SOURCE_ICON, SOURCE_TONE, SourceChip } from "./source-chip";
import { SOURCE_LABEL, SOURCES, sourceOf } from "./sources";

export default async function ReviewPage() {
  const s = await requireSession();
  const w = await loadThisWeek(s);
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const [{ data: cards }, { data: todays }, { data: drills }] = await Promise.all([
    s.supabase
      .from("cards")
      .select("id, kind, front, back, fsrs, due_at, set_id, mistake_id, expression_position, sets(code, title, unit_id, unit_lesson)")
      .lte("due_at", now.toISOString())
      .order("due_at")
      .limit(200),
    s.supabase.from("card_reviews").select("card_id, rating").gte("reviewed_at", startOfDay.toISOString()),
    s.supabase.from("drills").select("id, kind, items, available_from, completed_at, score, sets(title)").is("completed_at", null),
  ]);
  const reviewedIds = new Set((todays ?? []).map((r) => r.card_id));
  const today = pickToday(cards ?? [], now, reviewedIds.size, 0);

  // Audio for expression cards (private bucket, short-lived URLs).
  const paths = today
    .filter((c) => c.kind === "expression" && c.expression_position)
    .map((c) => `${(c.sets as unknown as { code: string } | null)?.code}/expr-${c.expression_position}.mp3`);
  const audio: Record<string, string> = {};
  if (paths.length) {
    const { data } = await adminClient().storage.from("set-audio").createSignedUrls(paths, 3600);
    data?.forEach((d, i) => d.signedUrl && (audio[paths[i]] = d.signedUrl));
  }
  // Where each card came from: the mistake's source, and the set's lesson number on the student's path.
  const mistakeIds = today.map((c) => c.mistake_id).filter((x): x is string => !!x);
  const [{ data: mistakeRows }, { data: units }] = await Promise.all([
    mistakeIds.length ? s.supabase.from("mistakes").select("id, source").in("id", mistakeIds) : Promise.resolve({ data: [] as { id: string; source: string }[] }),
    s.supabase.from("units").select("id, position, lessons").eq("rank", w.student?.level ?? "n5").order("position"),
  ]);
  const mistakeSource = new Map((mistakeRows ?? []).map((m) => [m.id as string, m.source as string]));
  const offset = new Map<string, number>();
  let before = 0;
  for (const u of units ?? []) {
    offset.set(u.id as string, before);
    before += u.lessons as number;
  }
  type SetInfo = { code: string; title: string; unit_id: string | null; unit_lesson: number | null } | null;
  const session = today.map((c) => {
    const set = c.sets as unknown as SetInfo;
    return {
      id: c.id,
      kind: c.kind,
      front: c.front,
      back: c.back,
      reps: Number(c.fsrs?.reps ?? 0),
      audio: audio[`${set?.code}/expr-${c.expression_position}.mp3`],
      source: sourceOf(c.kind, c.mistake_id ? mistakeSource.get(c.mistake_id) : null),
      setTitle: set?.title ?? null,
      lessonNo: set?.unit_id && offset.has(set.unit_id) && set.unit_lesson ? offset.get(set.unit_id)! + set.unit_lesson : null,
    };
  });
  const bySource = SOURCES.map((k) => ({ k, n: session.filter((c) => c.source === k).length }));
  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: w.tz }).format(now);
  const openDrills = (drills ?? []).filter((d) => drillOpen(d.available_from, todayStr));
  const weekend = isWeekend(now, w.tz);
  const { data: diary } = await s.supabase
    .from("diary_entries")
    .select("id, text, correction, created_at")
    .order("created_at", { ascending: false })
    .limit(3);

  return (
    <>
      <PageHeader title="Review" />
      <Card title={`Today · ${session.length} cards`}>
        {session.length === 0 ? (
          <Empty>No cards due right now.</Empty>
        ) : (
          <div className="space-y-6">
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Where today's cards come from">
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
            <ReviewSession introLevel={w.student?.level === "n5"} cards={session} />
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
