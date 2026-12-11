import { Check, GraduationCap, Lock } from "lucide-react";
import Link from "next/link";
import { Mascot } from "@/components/mascot";
import { Pop } from "@/components/pop";
import { RANK_INFO, type RankProgress, rankName, readiness, requirements, testState } from "@/lib/rank";
import { Bar, btn } from "./ui";

/** The rank as a tile: "N5" in a rounded square. */
export function RankTile({ rank, size = "md" }: { rank: string; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "size-16 rounded-3xl text-2xl" : size === "md" ? "size-12 rounded-2xl text-lg" : "size-9 rounded-xl text-sm";
  return <span className={`inline-flex shrink-0 items-center justify-center bg-kappa font-black text-white shadow-[0_4px_0_var(--color-kappa-strong)] ${box}`}>{rankName(rank)}</span>;
}

/** What it takes to sit the final test of the current rank. */
export function RequirementList({ p }: { p: RankProgress }) {
  return (
    <ul className="space-y-3.5">
      {requirements(p).map((r) => (
        <li key={r.key}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm font-bold">
            <span className="flex items-center gap-2">
              <span className={`flex size-5 items-center justify-center rounded-full ${r.met ? "bg-kappa text-white" : "border-2 border-stone-300"}`}>
                {r.met ? <Check className="size-3" strokeWidth={4} aria-hidden /> : null}
              </span>
              {r.label}
            </span>
            <span className="text-stone-500 tabular-nums">
              {r.value} / {r.target}
            </span>
          </div>
          <Bar value={r.value} max={r.target} className="h-2.5" color={r.met ? "bg-kappa" : "bg-xp"} />
        </li>
      ))}
    </ul>
  );
}

/** The head of the path: the rank, and how close the final test is (its requirements open on a click). */
export function RankHead({ p }: { p: RankProgress }) {
  const pct = readiness(p);
  return (
    <div className="flex items-center gap-4 rounded-3xl border-2 border-stone-200 bg-white p-4">
      <RankTile rank={p.rank} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="text-xl font-black">{RANK_INFO[p.rank].title}</p>
        {p.next_rank ? (
          <Pop
            label={`${rankName(p.rank)} final test`}
            side="start"
            panelClass="w-80"
            buttonClass="w-full rounded-xl text-left"
            className="mt-1.5 w-full"
            trigger={
              <span className="flex items-center gap-2">
                <Bar value={pct} max={100} color="bg-xp" className="h-3 flex-1" />
                <span className="text-sm font-extrabold text-amber-600">→ {rankName(p.next_rank)}</span>
              </span>
            }
          >
            <div className="game rounded-3xl border-2 border-stone-200 bg-white p-5 shadow-[var(--shadow-lift)]">
              <p className="mb-4 flex items-center gap-2 font-extrabold">
                <GraduationCap className="size-5 text-kappa" aria-hidden /> {rankName(p.rank)} final test
              </p>
              <RequirementList p={p} />
            </div>
          </Pop>
        ) : null}
      </div>
    </div>
  );
}

/** The final test, as the last stop of the rank's path: the tengu sets it. */
export function FinalStop({ p }: { p: RankProgress }) {
  const state = testState(p);
  const ready = state === "open" || state === "in_progress";
  return (
    <section aria-label="Final test" className="flex flex-col items-center gap-4 pt-4 text-center">
      <span
        className={`relative flex size-32 items-end justify-center rounded-full ${
          state === "top" || ready ? "bg-amber-100 shadow-[0_7px_0_#c98d00] ring-8 ring-xp/25" : "bg-stone-200 shadow-[0_7px_0_#d6d3d1] grayscale"
        }`}
      >
        <Mascot character="tengu" action={state === "top" ? "fun" : ready ? "wave" : "sleep"} size={112} className="mb-2" />
        {ready || state === "top" ? null : (
          <span className="absolute -right-1 -bottom-1 flex size-9 items-center justify-center rounded-full border-4 border-white bg-stone-300 text-white">
            <Lock className="size-4" strokeWidth={3} aria-hidden />
          </span>
        )}
      </span>
      <p className="text-xl font-black">{state === "top" ? "Top rank" : `${rankName(p.rank)} → ${rankName(p.next_rank)}`}</p>
      {ready ? (
        <Link href="/rank-test" className={btn.gold}>
          {state === "open" ? "Take the final test" : "Continue the test"}
        </Link>
      ) : state === "no_test" ? (
        <p className="text-sm font-bold text-stone-400">Coming soon</p>
      ) : null}
    </section>
  );
}
