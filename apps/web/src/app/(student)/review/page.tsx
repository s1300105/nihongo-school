import { buttonClass, Card, Empty, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { drillOpen, pickToday } from "@/lib/review-queue";
import { adminClient } from "@/lib/server/admin";
import { loadThisWeek } from "@/lib/student";
import { isWeekend } from "@/lib/week";
import { submitDiary } from "./actions";
import { DrillForm } from "./drill-form";
import { ReviewSession } from "./review-session";

export default async function ReviewPage() {
  const s = await requireSession();
  const w = await loadThisWeek(s);
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const [{ data: cards }, { data: todays }, { data: drills }] = await Promise.all([
    s.supabase
      .from("cards")
      .select("id, kind, front, back, fsrs, due_at, set_id, expression_position, sets(code)")
      .lte("due_at", now.toISOString())
      .order("due_at")
      .limit(200),
    s.supabase.from("card_reviews").select("card_id, rating").gte("reviewed_at", startOfDay.toISOString()),
    s.supabase.from("drills").select("id, kind, items, available_from, completed_at, score").is("completed_at", null),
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
      <PageHeader title="Review" description="A few minutes a day: this week's expressions and your own mistakes, when you're about to forget them." />
      <Card title={`Cards (${today.length} today)`}>
        {today.length === 0 ? (
          <Empty>No cards due right now. 🎉</Empty>
        ) : (
          <ReviewSession
            introLevel={w.student?.level === "intro"}
            cards={today.map((c) => ({
              id: c.id,
              kind: c.kind,
              front: c.front,
              back: c.back,
              reps: Number(c.fsrs?.reps ?? 0),
              audio: audio[`${(c.sets as unknown as { code: string } | null)?.code}/expr-${c.expression_position}.mp3`],
            }))}
          />
        )}
      </Card>
      {openDrills.map((d) => (
        <Card key={d.id} title={d.kind === "fix" ? "Fix your sentences" : "Fill in the blank"}>
          <DrillForm id={d.id} kind={d.kind} items={d.items} />
        </Card>
      ))}
      {weekend || (diary ?? []).length ? (
        <Card title="Weekend diary (optional)">
          {weekend ? (
            <form action={submitDiary} className="space-y-3">
              <p className="text-sm text-stone-600">Write 3 sentences about your week, using 3 of this week's expressions.</p>
              <input type="hidden" name="setId" value={w.set?.id ?? ""} />
              <textarea name="text" rows={4} lang="ja" className="jp w-full rounded-lg border border-stone-300 p-3" />
              <button className={buttonClass}>Send for correction</button>
            </form>
          ) : null}
          <ul className="mt-4 space-y-4">
            {(diary ?? []).map((d) => (
              <li key={d.id} className="jp rounded-lg bg-stone-50 p-3 text-sm">
                <div>{d.text}</div>
                {d.correction ? (
                  <div className="mt-2">
                    <div className="font-medium text-green-800">{d.correction.corrected_text}</div>
                    <ul className="mt-1 list-disc pl-5 text-stone-600">
                      {d.correction.corrections.map((c: { said: string; correct: string; note_en: string }, i: number) => (
                        <li key={i}>
                          {c.said} → {c.correct}: {c.note_en}
                        </li>
                      ))}
                    </ul>
                    {d.correction.good_points_en?.length ? (
                      <p className="mt-1 text-green-700">👍 {d.correction.good_points_en.join(" ")}</p>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-1 text-stone-500">Correction coming…</div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
