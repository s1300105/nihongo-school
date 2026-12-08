import { ArrowRight, Check, Clock, GraduationCap, Lock, Trophy } from "lucide-react";
import Link from "next/link";
import { RANK_INFO, RANKS, type Rank, type RankProgress, rankName, readiness, requirements, testState } from "@/lib/rank";

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The rank as a tile: "N5" in a rounded square. */
export function RankTile({ rank, size = "md", tone = "brand" }: { rank: string; size?: "sm" | "md" | "lg"; tone?: "brand" | "white" }) {
  const box = size === "lg" ? "size-14 rounded-2xl text-xl sm:size-20 sm:rounded-3xl sm:text-3xl" : size === "md" ? "size-12 rounded-2xl text-lg" : "size-9 rounded-xl text-sm";
  const color = tone === "white" ? "bg-white text-brand-strong shadow-sm" : "bg-brand text-white shadow-sm";
  return <span className={`inline-flex shrink-0 items-center justify-center font-bold tracking-tight ${box} ${color}`}>{rankName(rank)}</span>;
}

/** A compact link to the roadmap with the student's rank and how close the final test is (for the home page). */
export function RankChip({ p }: { p: RankProgress }) {
  const pct = readiness(p);
  const info = RANK_INFO[p.rank];
  return (
    <Link
      href="/roadmap"
      className="group flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-white py-2.5 pr-4 pl-2.5 shadow-[var(--shadow-card)] transition hover:border-stone-300 hover:shadow-[var(--shadow-lift)]"
    >
      <RankTile rank={p.rank} />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">Your rank</p>
        <p className="font-semibold text-stone-900">
          {rankName(p.rank)} <span className="font-normal text-stone-500">· {info.title}</span>
        </p>
        {p.next_rank ? (
          <div className="mt-1 flex items-center gap-2">
            <span className="h-1.5 w-24 overflow-hidden rounded-full bg-stone-100">
              <span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </span>
            <span className="text-xs text-stone-500">
              {pct}% to {rankName(p.next_rank)} test
            </span>
          </div>
        ) : (
          <p className="mt-0.5 text-xs text-stone-500">Top rank</p>
        )}
      </div>
      <ArrowRight className="ml-1 size-4 text-stone-300 transition group-hover:text-stone-500" aria-hidden />
    </Link>
  );
}

/** The five ranks in a row, on the coloured band: cleared, current and ahead. */
function MiniLadder({ rank, cleared }: { rank: Rank; cleared: Record<string, string> }) {
  const at = RANKS.indexOf(rank);
  return (
    <ol className="flex items-center" aria-label="Ranks N5 to N1">
      {RANKS.map((r, i) => {
        const state = i < at ? "done" : i === at ? "current" : "ahead";
        return (
          <li key={r} className={`flex items-center ${i === RANKS.length - 1 ? "" : "flex-1"}`}>
            <span
              title={state === "done" && cleared[r] ? `Cleared ${fmt(cleared[r])}` : undefined}
              className={`flex size-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                state === "done"
                  ? "bg-white/25 text-white"
                  : state === "current"
                    ? "bg-white text-brand-strong shadow-[0_0_0_4px_rgb(255_255_255/0.25)]"
                    : "border border-dashed border-white/50 text-white/70"
              }`}
              aria-current={state === "current" ? "step" : undefined}
            >
              {state === "done" ? <Check className="size-4" aria-label={`${rankName(r)} cleared`} /> : rankName(r)}
            </span>
            {i < RANKS.length - 1 ? <span className={`mx-1 h-0.5 flex-1 rounded-full ${i < at ? "bg-white/70" : "bg-white/25"}`} /> : null}
          </li>
        );
      })}
    </ol>
  );
}

/** The top of the roadmap: the student's rank, what it means, and how close the next one is. */
export function RankHero({ p, cleared }: { p: RankProgress; cleared: Record<string, string> }) {
  const info = RANK_INFO[p.rank];
  const reqs = requirements(p);
  const met = reqs.filter((r) => r.met).length;
  const pct = readiness(p);
  return (
    <div className="bg-gradient-to-br from-brand via-[#e8590c] to-orange-400 p-5 text-white sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 sm:gap-6">
        <div className="flex items-center gap-4 sm:gap-5">
          <RankTile rank={p.rank} size="lg" tone="white" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/80">Your rank</p>
            <h2 className="text-xl font-bold tracking-tight sm:text-3xl">
              {rankName(p.rank)} · {info.title}
            </h2>
            <p className="mt-1 hidden max-w-md text-sm text-white/85 sm:block">{info.can}</p>
            <p className="mt-1 text-xs text-white/75 sm:mt-2">
              Since {fmt(p.since)} · week {p.weeks + 1} at {rankName(p.rank)}
            </p>
          </div>
        </div>
        {p.next_rank ? (
          <div className="w-full rounded-2xl bg-white/15 px-4 py-3 ring-1 ring-inset ring-white/25 sm:w-64 sm:py-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-white/85">Next: {rankName(p.next_rank)}</span>
              <span className="text-xl font-bold sm:text-2xl">{pct}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-white/80">
              {met} of {reqs.length} requirements for the final test
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-3 text-sm font-medium ring-1 ring-inset ring-white/25">
            <Trophy className="size-5" aria-hidden /> Top rank
          </div>
        )}
      </div>
      <div className="mt-4 sm:mt-6">
        <MiniLadder rank={p.rank} cleared={cleared} />
      </div>
    </div>
  );
}

function Bar({ value, target, met }: { value: number; target: number; met: boolean }) {
  const pct = target ? Math.min(100, Math.round((value / target) * 100)) : 100;
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-stone-100">
      <div className={`h-full rounded-full ${met ? "bg-emerald-500" : "bg-brand/70"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** What it takes to sit the final test of the current rank. */
export function RequirementList({ p }: { p: RankProgress }) {
  const reqs = requirements(p);
  const met = reqs.filter((r) => r.met).length;
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold">To take the {rankName(p.rank)} final test</h3>
        <span className="text-xs text-stone-500">
          <span className="font-semibold text-stone-900">{met}</span> of {reqs.length}
        </span>
      </div>
      <ul className="space-y-3.5">
        {reqs.map((r) => (
          <li key={r.key}>
            <div className="mb-1 flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-medium text-stone-800">
                <span className={`flex size-4 items-center justify-center rounded-full ${r.met ? "bg-emerald-500 text-white" : "border border-stone-300 bg-white"}`}>
                  {r.met ? <Check className="size-2.5" aria-hidden /> : null}
                </span>
                {r.label}
              </span>
              <span className="whitespace-nowrap tabular-nums text-xs text-stone-600">
                {r.key === "teacher" ? (r.met ? "Recommended" : "Not yet") : `${r.value} / ${r.target}`}
              </span>
            </div>
            {r.key !== "teacher" ? <Bar value={r.value} target={r.target} met={r.met} /> : null}
            <p className="mt-1 text-xs text-stone-500">{r.hint}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The final test, as the last stop of the rank's path. */
export function FinalStop({ p }: { p: RankProgress }) {
  const state = testState(p);
  const reqs = requirements(p);
  const next = rankName(p.next_rank);
  const ready = state === "open" || state === "in_progress";
  return (
    <section aria-label="Final test" className="flex flex-col items-center pt-2 text-center">
      <span
        className={`flex size-24 items-center justify-center rounded-full ${
          state === "top"
            ? "bg-amber-400 text-white shadow-[0_7px_0_#b45309]"
            : ready
              ? "bg-gradient-to-br from-brand to-orange-500 text-white shadow-[0_7px_0_#9a3412] ring-8 ring-brand/20"
              : "bg-stone-200 text-stone-400 shadow-[0_7px_0_#d6d3d1]"
        }`}
      >
        {state === "top" ? <Trophy className="size-10" aria-hidden /> : ready ? <GraduationCap className="size-10" aria-hidden /> : <Lock className="size-9" aria-hidden />}
      </span>
      <div className={`mt-5 w-full max-w-sm rounded-2xl p-5 ${ready ? "bg-gradient-to-br from-brand to-orange-500 text-white shadow-[var(--shadow-lift)]" : "border-2 border-dashed border-stone-200 bg-stone-50/60"}`}>
        <p className={`text-[11px] font-semibold uppercase tracking-wider ${ready ? "text-white/80" : "text-stone-500"}`}>The goal of {rankName(p.rank)}</p>
        <h3 className={`mt-1 text-lg font-bold ${ready ? "" : "text-stone-800"}`}>
          {state === "top" ? "You are at the top rank" : `${rankName(p.rank)} final test → ${next}`}
        </h3>
        <p className={`mt-1 text-sm ${ready ? "text-white/85" : "text-stone-500"}`}>
          {state === "top"
            ? "Keep going with a new set every week."
            : state === "open"
              ? `You are ready. Score ${p.pass_score}% or more to move up to ${next}.`
              : state === "in_progress"
                ? "You have started the test. Pick up where you left off."
                : state === "wait_retake"
                  ? `Last score ${p.last_score}%. You can try again from ${fmt(p.retake_from!)}.`
                  : state === "no_test"
                    ? "The final test for this rank is being prepared."
                    : `Opens when all ${reqs.length} requirements are met (${reqs.filter((r) => !r.met).length} to go). Pass it with ${p.pass_score}% or more to move up to ${next}.`}
        </p>
        {ready ? (
          <Link
            href="/rank-test"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-strong shadow-sm hover:bg-brand-soft"
          >
            {state === "open" ? "Take the final test" : "Continue the test"} <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : state === "wait_retake" ? (
          <span className="mt-3 inline-flex items-center gap-2 text-sm text-stone-500">
            <Clock className="size-4" aria-hidden /> Review this rank&apos;s sets meanwhile
          </span>
        ) : null}
      </div>
    </section>
  );
}
