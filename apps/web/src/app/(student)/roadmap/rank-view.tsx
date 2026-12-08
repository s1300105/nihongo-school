import { ArrowRight, Check, Clock, GraduationCap, Lock, Trophy } from "lucide-react";
import Link from "next/link";
import { RANKS, type RankProgress, rankName, requirements, testState } from "@/lib/rank";

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** N5 → N1, with the ranks cleared, the current one and those ahead. */
export function RankLadder({ rank, cleared }: { rank: string; cleared: Record<string, string> }) {
  const at = RANKS.indexOf(rank as (typeof RANKS)[number]);
  return (
    <ol className="grid grid-cols-5 gap-1">
      {RANKS.map((r, i) => {
        const state = i < at ? "done" : i === at ? "current" : "ahead";
        return (
          <li key={r} className="flex flex-col items-center gap-2 text-center">
            <div className="flex w-full items-center">
              <span className={`h-1 flex-1 rounded-full ${i === 0 ? "bg-transparent" : i <= at ? "bg-emerald-400" : "bg-stone-200"}`} />
              <span
                className={`flex size-12 shrink-0 items-center justify-center rounded-2xl text-sm font-bold sm:size-14 sm:text-base ${
                  state === "done"
                    ? "bg-emerald-500 text-white"
                    : state === "current"
                      ? "bg-brand text-white shadow-[0_0_0_6px_rgb(217_72_15/0.15)]"
                      : "border-2 border-dashed border-stone-300 bg-white text-stone-400"
                }`}
              >
                {state === "done" ? <Check className="size-5" aria-hidden /> : rankName(r)}
              </span>
              <span className={`h-1 flex-1 rounded-full ${i === RANKS.length - 1 ? "bg-transparent" : i < at ? "bg-emerald-400" : "bg-stone-200"}`} />
            </div>
            <div>
              <p className={`text-sm font-semibold ${state === "ahead" ? "text-stone-400" : "text-stone-900"}`}>{rankName(r)}</p>
              <p className="text-[11px] text-stone-500">
                {state === "done" ? (cleared[r] ? `Cleared ${fmt(cleared[r])}` : "Cleared") : state === "current" ? "You are here" : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Bar({ value, target, met }: { value: number; target: number; met: boolean }) {
  const pct = target ? Math.min(100, Math.round((value / target) * 100)) : 100;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-stone-100">
      <div className={`h-full rounded-full ${met ? "bg-emerald-500" : "bg-brand/70"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** What it takes to sit the final test of the current rank, and the test itself. */
export function RankRequirements({ p }: { p: RankProgress }) {
  const reqs = requirements(p);
  const met = reqs.filter((r) => r.met).length;
  const state = testState(p);
  const next = rankName(p.next_rank);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div>
        <div className="mb-4 flex items-baseline justify-between">
          <h3 className="font-semibold">To take the {rankName(p.rank)} final test</h3>
          <span className="text-sm text-stone-500">
            <span className="font-semibold text-stone-900">{met}</span> of {reqs.length} met
          </span>
        </div>
        <ul className="space-y-4">
          {reqs.map((r) => (
            <li key={r.key}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-medium text-stone-800">
                  <span className={`flex size-5 items-center justify-center rounded-full ${r.met ? "bg-emerald-500 text-white" : "border border-stone-300 bg-white"}`}>
                    {r.met ? <Check className="size-3" aria-hidden /> : null}
                  </span>
                  {r.label}
                </span>
                <span className="tabular-nums text-stone-600">
                  {r.key === "teacher" ? (r.met ? "Recommended" : "Not yet") : `${r.value} / ${r.target}${r.unit ? ` ${r.unit}` : ""}`}
                </span>
              </div>
              {r.key !== "teacher" ? <Bar value={r.value} target={r.target} met={r.met} /> : null}
              <p className="mt-1 text-xs text-stone-500">{r.hint}</p>
            </li>
          ))}
        </ul>
      </div>
      <div
        className={`flex flex-col rounded-2xl p-5 ${
          state === "open" || state === "in_progress" ? "bg-gradient-to-br from-brand to-orange-500 text-white" : "border border-dashed border-stone-300 bg-stone-50"
        }`}
      >
        <div className="flex items-center gap-2">
          {state === "top" ? <Trophy className="size-5" aria-hidden /> : state === "open" || state === "in_progress" ? <GraduationCap className="size-5" aria-hidden /> : <Lock className="size-5 text-stone-400" aria-hidden />}
          <h3 className={`font-semibold ${state === "open" || state === "in_progress" ? "" : "text-stone-800"}`}>
            {state === "top" ? "Top rank" : `${rankName(p.rank)} final test`}
          </h3>
        </div>
        <p className={`mt-2 flex-1 text-sm ${state === "open" || state === "in_progress" ? "text-white/85" : "text-stone-500"}`}>
          {state === "top"
            ? "You are at N1, the last rank. Keep going with a new set every week."
            : state === "open"
              ? `You are ready. Score ${p.pass_score}% or more to move up to ${next}.`
              : state === "in_progress"
                ? "You have started the test. Pick up where you left off."
                : state === "wait_retake"
                  ? `Last score ${p.last_score}%. You can try again from ${fmt(p.retake_from!)}.`
                  : state === "no_test"
                    ? "The final test for this rank is being prepared."
                    : `Opens when all ${reqs.length} are met. Pass it (${p.pass_score}%+) to move up to ${next}.`}
        </p>
        {state === "open" || state === "in_progress" ? (
          <Link href="/rank-test" className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-strong shadow-sm hover:bg-brand-soft">
            {state === "open" ? "Take the final test" : "Continue the test"} <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : state === "wait_retake" ? (
          <span className="mt-4 inline-flex items-center gap-2 text-sm text-stone-500">
            <Clock className="size-4" aria-hidden /> Review this rank's sets meanwhile
          </span>
        ) : null}
        {state === "locked" ? (
          <p className="mt-4 text-xs text-stone-400">
            {reqs.filter((r) => !r.met).length} still to go · at {rankName(p.rank)} since {fmt(p.since)}
          </p>
        ) : null}
      </div>
    </div>
  );
}

