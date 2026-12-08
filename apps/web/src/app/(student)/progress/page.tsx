import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";

/** weekly_reports.content as the worker writes it (report.weekly): the AI's text plus the week's facts. */
type Report = {
  text: { headline_en: string; pattern_tip_en: string | null; encouragement_en: string; next_goal_en: string };
  steps?: { prep: boolean; practice_sessions: number; lesson_attended: boolean; review_days: number; review_cards: number };
};

export default async function ProgressPage() {
  const s = await requireSession();
  const [{ data: reports }, { data: items }, { data: patterns }, { data: mistakes }] = await Promise.all([
    s.supabase.from("weekly_reports").select("week_start, content, teacher_comment").order("week_start", { ascending: false }).limit(8),
    s.supabase.from("student_items").select("item_type, status, correct_uses"),
    s.supabase.from("mistake_patterns").select("label, mistake_type, occurrences, last_seen").order("occurrences", { ascending: false }).limit(5),
    s.supabase.from("mistakes").select("said, correct, note_en, created_at, source").order("created_at", { ascending: false }).limit(10),
  ]);
  const acquired = (items ?? []).filter((i) => i.status === "acquired").length;
  const learning = (items ?? []).filter((i) => i.status === "learning").length;
  const latest = reports?.[0];
  const report = latest?.content as Report | undefined;
  const content = report?.text;
  const steps = report?.steps;

  return (
    <>
      <PageHeader title="Progress" description="What you can already use, and what you're still learning." />
      <div className="grid gap-3 sm:grid-cols-3">
        <Card title="Expressions you can use">
          <div className="text-3xl font-bold text-brand">{acquired}</div>
          <p className="text-sm text-stone-500">used correctly and remembered for 3+ weeks</p>
        </Card>
        <Card title="Still learning">
          <div className="text-3xl font-bold">{learning}</div>
        </Card>
        <Card title="Weeks of reports">
          <div className="text-3xl font-bold">{reports?.length ?? 0}</div>
        </Card>
      </div>

      <Card title="This week's report">
        {content ? (
          <div className="space-y-2">
            <p className="text-lg font-medium">{content.headline_en}</p>
            {steps ? (
              <p className="flex flex-wrap gap-2 text-sm">
                <Badge tone={steps.prep ? "green" : "stone"}>Prep {steps.prep ? "✓" : "—"}</Badge>
                <Badge tone={steps.practice_sessions ? "green" : "stone"}>AI practice ×{steps.practice_sessions}</Badge>
                <Badge tone={steps.lesson_attended ? "green" : "stone"}>Lesson {steps.lesson_attended ? "✓" : "—"}</Badge>
                <Badge tone={steps.review_days ? "green" : "stone"}>Review {steps.review_days} days</Badge>
              </p>
            ) : null}
            {content.pattern_tip_en ? <p>{content.pattern_tip_en}</p> : null}
            <p className="text-green-800">{content.encouragement_en}</p>
            <p>
              <Badge tone="blue">Next goal</Badge> {content.next_goal_en}
            </p>
            {latest?.teacher_comment ? (
              <blockquote className="border-l-4 border-brand pl-3 text-stone-700">From your teacher: {latest.teacher_comment}</blockquote>
            ) : null}
          </div>
        ) : (
          <Empty>Your first weekly report arrives on Sunday evening.</Empty>
        )}
      </Card>

      <Card title="Patterns to watch">
        {(patterns ?? []).length === 0 ? (
          <Empty>No repeated patterns yet.</Empty>
        ) : (
          <ul className="space-y-1">
            {(patterns ?? []).map((p) => (
              <li key={p.label} className="flex items-center gap-2">
                <Badge tone="amber">{p.mistake_type}</Badge> <span className="jp">{p.label}</span>
                <span className="text-xs text-stone-500">×{p.occurrences}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Recent corrections">
        {(mistakes ?? []).length === 0 ? (
          <Empty>Nothing yet.</Empty>
        ) : (
          <ul className="jp space-y-2 text-sm">
            {(mistakes ?? []).map((m, i) => (
              <li key={i}>
                <span className="text-red-700 line-through">{m.said}</span> → <span className="text-green-800">{m.correct}</span>
                <span className="text-stone-500"> — {m.note_en}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
