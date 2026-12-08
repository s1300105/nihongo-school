import { ArrowRight, PartyPopper, RotateCcw } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ButtonLink, Card } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { rankName } from "@/lib/rank";
import { loadRankProgress } from "@/lib/server/rank";

export default async function RankTestResult({ searchParams }: { searchParams: Promise<{ attempt?: string }> }) {
  const { attempt } = await searchParams;
  const s = await requireSession();
  const { data: a } = attempt
    ? await s.supabase.from("rank_test_attempts").select("rank, score, passed, submitted_at").eq("id", attempt).eq("student_id", s.userId).maybeSingle()
    : { data: null };
  if (!a?.submitted_at) redirect("/roadmap");
  const p = await loadRankProgress(s);
  if (a.passed) {
    return (
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand via-[#e8590c] to-orange-400 p-8 text-white shadow-[var(--shadow-lift)] sm:p-10">
        <PartyPopper className="size-10" aria-hidden />
        <p className="mt-4 text-sm font-semibold uppercase tracking-wider text-white/80">{rankName(a.rank)} final test · {a.score}%</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">You passed. Welcome to {rankName(p?.rank)}!</h1>
        <p className="mt-3 max-w-lg text-white/85">
          From next week your sets are {rankName(p?.rank)} sets. Your class may change to match your new rank: we will let you know.
        </p>
        <Link href="/roadmap" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-brand-strong shadow-sm hover:bg-brand-soft">
          See your roadmap <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>
    );
  }
  return (
    <Card>
      <RotateCcw className="size-8 text-stone-400" aria-hidden />
      <h1 className="mt-3 text-2xl font-bold tracking-tight">{a.score}% — not this time</h1>
      <p className="mt-2 max-w-lg text-stone-600">
        You need {p?.pass_score ?? 80}% to move up. Keep going with this rank&apos;s sets and reviews; you can try again
        {p?.retake_from ? ` from ${new Date(p.retake_from).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : " soon"}.
      </p>
      <div className="mt-6">
        <ButtonLink href="/roadmap" secondary>
          Back to your roadmap
        </ButtonLink>
      </div>
    </Card>
  );
}
