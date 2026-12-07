import Link from "next/link";
import { Badge, ButtonLink, Card, Empty } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { limits } from "@/lib/env";
import { loadThisWeek } from "@/lib/student";
import { formatDateTime } from "@/lib/week";
import { rateLesson } from "./actions";
import { StartPractice } from "./start-practice";

export default async function Home() {
  const s = await requireSession();
  const w = await loadThisWeek(s);
  if (!w.student) {
    return <Card title="Welcome">Your staff account has no student profile. Open the staff area from the menu.</Card>;
  }
  if (!w.student.level) {
    return (
      <Card title="Welcome! Let's find your level">
        <p className="mb-4 text-stone-600">A 5-minute check so your weekly sets fit you.</p>
        <ButtonLink href="/placement">Take the level check</ButtonLink>
      </Card>
    );
  }
  const set = w.set;
  let prepDone = false;
  let practiceSessions: { id: string; status: string }[] = [];
  if (set) {
    const [{ data: prep }, { data: sessions }] = await Promise.all([
      s.supabase.from("prep_progress").select("completed_at").eq("student_id", s.userId).eq("set_id", set.id).maybeSingle(),
      s.supabase.from("practice_sessions").select("id, status").eq("student_id", s.userId).eq("set_id", set.id),
    ]);
    prepDone = !!prep?.completed_at;
    practiceSessions = sessions ?? [];
  }
  const { count: dueCards } = await s.supabase
    .from("cards")
    .select("id", { count: "exact", head: true })
    .lte("due_at", new Date().toISOString());
  // The last lesson the student attended in the past 3 days and has not rated yet.
  const { data: recent } = await s.supabase
    .from("lesson_attendance")
    .select("lesson_id, lessons(starts_at)")
    .eq("student_id", s.userId)
    .eq("attended", true)
    .limit(5);
  const { data: rated } = await s.supabase.from("lesson_feedback").select("lesson_id").eq("student_id", s.userId);
  const ratedIds = new Set((rated ?? []).map((r) => r.lesson_id));
  const toRate = (recent ?? []).find((r) => {
    const at = (r.lessons as unknown as { starts_at: string } | null)?.starts_at;
    return at && Date.now() - new Date(at).getTime() < 3 * 86_400_000 && !ratedIds.has(r.lesson_id);
  });
  const active = practiceSessions.find((p) => p.status === "active");
  const finished = practiceSessions.filter((p) => p.status !== "active").length;
  const canStart = finished < limits.practiceSessionsPerSet();

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">Hi {w.profile?.display_name || "there"} 👋</h1>
        <p className="text-stone-600">Week of {w.week}</p>
      </div>
      {w.student.status === "trial" || w.student.status === "cancelled" ? (
        <Card className="border-amber-300 bg-amber-50">
          <p className="text-sm">
            {w.student.status === "trial" ? "You are on a trial." : "Your plan is not active."}{" "}
            <Link href="/account" className="font-medium text-brand underline">
              Choose a plan
            </Link>{" "}
            to join a group lesson.
          </p>
        </Card>
      ) : null}
      {toRate ? (
        <Card title="How was your lesson?">
          <form action={rateLesson} className="flex flex-wrap items-center gap-3 text-sm">
            <input type="hidden" name="lessonId" value={toRate.lesson_id} />
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="flex items-center gap-1">
                <input type="radio" name="rating" value={n} required /> {"★".repeat(n)}
              </label>
            ))}
            <input name="comment" placeholder="Anything to tell us? (optional)" className="flex-1 rounded-lg border border-stone-300 px-3 py-2" />
            <button className="rounded-lg bg-brand px-4 py-2 text-white">Send</button>
          </form>
        </Card>
      ) : null}
      {!set ? (
        <Card title="This week's set">
          <Empty>This week's set is not published yet. Check back on Monday.</Empty>
        </Card>
      ) : (
        <Card title={<span>This week: {set.title}</span>}>
          <ol className="grid gap-3 sm:grid-cols-4">
            <Step n={1} title="Prepare" done={prepDone}>
              <Link className="text-brand underline" href={`/sets/${set.code}/prep`}>
                {prepDone ? "Open again" : "Start"}
              </Link>
            </Step>
            <Step n={2} title="Practise with AI" done={finished > 0}>
              {active ? (
                <Link className="text-brand underline" href={`/practice/${active.id}`}>
                  Continue
                </Link>
              ) : canStart ? (
                <StartPractice setCode={set.code} label={finished > 0 ? "Practise again" : "Start"} />
              ) : (
                <span className="text-stone-500">Done for this week</span>
              )}
            </Step>
            <Step n={3} title="Lesson" done={w.nextLesson?.status === "approved"}>
              {w.nextLesson ? (
                <span>
                  {formatDateTime(w.nextLesson.starts_at, w.tz)}
                  {w.nextLesson.groups?.zoom_url ? (
                    <>
                      {" · "}
                      <a className="text-brand underline" href={w.nextLesson.groups.zoom_url}>
                        Zoom
                      </a>
                    </>
                  ) : null}
                </span>
              ) : (
                <span className="text-stone-500">No group yet</span>
              )}
            </Step>
            <Step n={4} title="Review" done={false}>
              <Link className="text-brand underline" href="/review">
                {dueCards ? `${dueCards} cards due` : "Open"}
              </Link>
            </Step>
          </ol>
        </Card>
      )}
    </>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <li className="rounded-lg border border-stone-200 p-3">
      <div className="flex items-center justify-between text-xs text-stone-500">
        <span>Step {n}</span>
        {done ? <Badge tone="green">Done</Badge> : null}
      </div>
      <div className="font-medium">{title}</div>
      <div className="mt-2 text-sm">{children}</div>
    </li>
  );
}
