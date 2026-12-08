import { CircleCheck, Clock, GraduationCap, ListChecks } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, PageHeader, buttonClass } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { rankName, testState } from "@/lib/rank";
import { loadRankProgress } from "@/lib/server/rank";
import { startRankTest } from "./actions";
import { type Question, TestForm } from "./test-form";

export default async function RankTestPage() {
  const s = await requireSession();
  const p = await loadRankProgress(s);
  if (!p) redirect("/roadmap");
  const state = testState(p);
  if (state !== "open" && state !== "in_progress") redirect("/roadmap");
  const { data: test } = await s.supabase.from("rank_tests").select("id, title, questions").eq("id", p.test_id!).maybeSingle();
  if (!test) redirect("/roadmap");
  const questions = (test.questions ?? []) as Question[];
  const sections = [...new Set(questions.map((q) => q.section ?? "other"))];

  if (state === "in_progress") {
    return (
      <>
        <PageHeader eyebrow={`Rank ${rankName(p.rank)} final test`} title={test.title} description={`Choose one answer for each question. You need ${p.pass_score}% to move up to ${rankName(p.next_rank)}.`} />
        <TestForm attempt={p.open_attempt!} questions={questions} />
      </>
    );
  }
  return (
    <>
      <PageHeader eyebrow={`Rank ${rankName(p.rank)}`} title={test.title} description={`Pass it to move up to ${rankName(p.next_rank)}.`} />
      <Card>
        <ul className="grid gap-4 sm:grid-cols-3">
          <li className="flex gap-3">
            <ListChecks className="size-5 text-brand" aria-hidden />
            <div>
              <p className="font-semibold">{questions.length} questions</p>
              <p className="text-sm text-stone-500">{sections.join(", ")}</p>
            </div>
          </li>
          <li className="flex gap-3">
            <CircleCheck className="size-5 text-brand" aria-hidden />
            <div>
              <p className="font-semibold">{p.pass_score}% to pass</p>
              <p className="text-sm text-stone-500">Then you move up to {rankName(p.next_rank)}</p>
            </div>
          </li>
          <li className="flex gap-3">
            <Clock className="size-5 text-brand" aria-hidden />
            <div>
              <p className="font-semibold">One sitting, about 30 minutes</p>
              <p className="text-sm text-stone-500">If you do not pass, you can try again after {p.retake_days} days</p>
            </div>
          </li>
        </ul>
        <form action={startRankTest} className="mt-6 flex flex-wrap items-center gap-3">
          <button className={buttonClass}>
            <GraduationCap className="size-4" aria-hidden /> Start the test
          </button>
          <Link href="/roadmap" className="text-sm text-stone-500 hover:text-stone-800">
            Not now
          </Link>
        </form>
      </Card>
    </>
  );
}
