import { ArrowRight, CircleCheck, Clock, GraduationCap, ListChecks } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MascotSays } from "@/components/mascot";
import { Card, PageHeader, buttonClass } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { rankName, testState } from "@/lib/rank";
import { loadRankProgress } from "@/lib/server/rank";
import { startRankTest } from "./actions";
import { RankTile } from "@/components/game/rank";
import { type Question, TestForm } from "./test-form";

export default async function RankTestPage() {
  const s = await requireSession();
  const p = await loadRankProgress(s);
  if (!p) redirect("/home");
  const state = testState(p);
  if (state !== "open" && state !== "in_progress") redirect("/home");
  const { data: test } = await s.supabase.from("rank_tests").select("id, title, questions").eq("id", p.test_id!).maybeSingle();
  if (!test) redirect("/home");
  const questions = (test.questions ?? []) as Question[];

  if (state === "in_progress") {
    return (
      <>
        <PageHeader title={test.title} />
        <TestForm attempt={p.open_attempt!} questions={questions} />
      </>
    );
  }
  return (
    <>
      <PageHeader title={test.title} />
      <MascotSays character="tengu" action="think" size={110} className="mb-4">
        Show me what you have learned, and I will let you pass to {rankName(p.next_rank)}.
      </MascotSays>
      <Card>
        <div className="flex items-center justify-center gap-4 py-2" aria-label={`${rankName(p.rank)} to ${rankName(p.next_rank)}`}>
          <RankTile rank={p.rank} size="lg" />
          <ArrowRight className="size-8 text-stone-300" aria-hidden />
          <span className="inline-flex size-14 items-center justify-center rounded-2xl border-2 border-dashed border-brand/40 text-xl font-bold text-brand sm:size-20 sm:rounded-3xl sm:text-3xl">
            {rankName(p.next_rank)}
          </span>
        </div>
        <ul className="mt-6 grid grid-cols-3 gap-3 text-center">
          {(
            [
              [ListChecks, `${questions.length}`, "questions"],
              [CircleCheck, `${p.pass_score}%`, "to pass"],
              [Clock, `${p.retake_days} days`, "to retry"],
            ] as const
          ).map(([Icon, value, label]) => (
            <li key={label} className="rounded-2xl bg-stone-50 p-4">
              <Icon className="mx-auto size-5 text-brand" aria-hidden />
              <p className="mt-2 text-xl font-bold">{value}</p>
              <p className="text-sm text-stone-500">{label}</p>
            </li>
          ))}
        </ul>
        <form action={startRankTest} className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button className={buttonClass}>
            <GraduationCap className="size-4" aria-hidden /> Start the test
          </button>
          <Link href="/home" className="text-sm text-stone-500 hover:text-stone-800">
            Not now
          </Link>
        </form>
      </Card>
    </>
  );
}
