import { Lock } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Furigana } from "@/components/furigana";
import { btn } from "@/components/game/ui";
import { Player } from "@/components/play/player";
import { requireSession } from "@/lib/auth";
import { GATE_BACKGROUND, GATE_PARTS, GATE_PASS, GATE_TOTAL, type GatePart } from "@/lib/lesson/gate";
import { gateRuns, gateState, isGateRank, leftUnfinished, loadGate, wrongAnswers } from "@/lib/server/gate";
import { GATE_LINES } from "@/lib/speech";
import { finishGate } from "./actions";
import { TenguScene } from "./tengu-scene";

/** Each gate's page: the last town's map to go back to, its name, and the road on after a pass. */
const GATE_PAGE = {
  n5: {
    back: "/home?town=n5-pass",
    name: "The Spring Gate",
    finish: "Finish Tengu's Pass to take the test.",
    onward: "The road goes on down to the summer coast.",
    // the next region's first town, its trip played on arriving (lib/movies.ts, N4's town 1)
    next: { href: "/home?town=n4-harbor&arrive=1", label: "On to the summer coast" },
  },
  n4: {
    back: "/home?town=n4-dream",
    name: "The Summer Gate",
    finish: "Finish the Dream Pass to take the test.",
    onward: "The road goes on to the old capital in autumn. See where you are on the journey.",
    next: null,
  },
} as const;

/**
 * The tengu's gate (関所, docs/ゲームと学び方.md): at the top of a region's last town (N5: Tengu's Pass, N4: the Dream
 * Pass), the test to leave the rank. The tengu speaks
 * first; the test is 30 questions with no time limit; 24 right passes. After a fail, a memory review opens it again.
 */
export default async function GatePage({ params, searchParams }: { params: Promise<{ rank: string }>; searchParams: Promise<{ start?: string; run?: string }> }) {
  const { rank } = await params;
  const { start, run } = await searchParams;
  if (!isGateRank(rank)) notFound();
  const s = await requireSession();
  const lines = GATE_LINES[rank];
  const background = GATE_BACKGROUND[rank];
  const { back: BACK, name, finish, onward, next } = GATE_PAGE[rank];

  if (run) {
    const runs = await gateRuns(s, rank);
    const r = runs.find((x) => x.id === run);
    if (!r) notFound();
    const wrong = await wrongAnswers(s, r.test_id as string | null, (r.wrong as number[]) ?? []);
    const score: Record<GatePart, number> = { words: r.words, grammar: r.grammar, reading: r.reading };
    return (
      <TenguScene background={background} lines={r.passed ? lines.pass : lines.fail} action={r.passed ? "mie" : "shake"}>
        <div className="rounded-3xl bg-white/90 p-4 text-left shadow-sm ring-1 ring-stone-900/[0.06]">
          <h1 className="text-center text-2xl font-black">{r.passed ? `You passed ${name.replace(/^The /, "the ")}!` : "Not this time"}</h1>
          <p className="text-center font-bold text-stone-500">
            {r.words + r.grammar + r.reading} of {GATE_TOTAL} right · {GATE_PASS} to pass
          </p>
          <ul className="mt-3 grid gap-1">
            {(Object.keys(GATE_PARTS) as GatePart[]).map((p) => (
              <li key={p} className="flex justify-between font-bold">
                <span>{GATE_PARTS[p].title}</span>
                <span className={score[p] >= 8 ? "text-kappa-strong" : "text-rose-600"}>
                  {score[p]}/{GATE_PARTS[p].count}
                </span>
              </li>
            ))}
          </ul>
          {r.xp || r.coins ? (
            <p className="mt-2 text-center font-black text-xp">
              +{r.xp} XP · +{r.coins} cucumbers
            </p>
          ) : null}
        </div>
        {r.passed ? (
          <>
            <p className="rounded-2xl bg-white/80 px-3 py-1.5 font-bold text-stone-600">{onward}</p>
            {next ? (
              <Link href={next.href} className={btn.green}>
                {next.label}
              </Link>
            ) : null}
            <Link href={`${BACK}&journey=1`} className={next ? btn.white : btn.green}>
              See the journey
            </Link>
            <Link href={BACK} className={btn.ghost}>
              Back to the pass
            </Link>
          </>
        ) : (
          <>
            <p className="rounded-2xl bg-white/80 px-3 py-1.5 font-bold text-stone-600">What you missed is waiting in your memory review. Do one review, then come back.</p>
            <Link href="/practice/review" className={btn.green}>
              Review now
            </Link>
            <Link href={BACK} className={btn.ghost}>
              Back to the pass
            </Link>
          </>
        )}
        {/* (after the buttons: a long list would push them off a phone's screen) */}
        {wrong.length ? (
          <details className="rounded-3xl bg-white/90 p-4 text-left shadow-sm ring-1 ring-stone-900/[0.06]" open={!r.passed}>
            <summary className="cursor-pointer font-extrabold text-stone-600">The right answers ({wrong.length} missed)</summary>
            <ul className="jp mt-2 grid max-h-72 gap-2 overflow-y-auto text-sm">
              {wrong.map((w, i) => (
                <li key={i} className="rounded-xl bg-stone-50 px-3 py-2">
                  <span className="block font-semibold break-words text-stone-500"><Furigana text={w.q} /></span>
                  <span className="block font-black break-words text-kappa-strong"><Furigana text={w.a} /></span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </TenguScene>
    );
  }

  const state = await gateState(s, rank);
  if (state === "places") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="size-10 text-stone-400" aria-hidden />
        <h1 className="text-2xl font-black">{name}</h1>
        <p className="max-w-sm font-bold text-stone-500">{finish}</p>
        <Link href="/home" className={btn.green}>
          Back to the map
        </Link>
      </div>
    );
  }
  if (state === "review") {
    return (
      <TenguScene background={background} lines={lines.fail} action="shake">
        <p className="font-bold text-stone-600">Do one memory review, then the gate opens again.</p>
        <Link href="/practice/review" className={btn.green}>
          Review now
        </Link>
        <Link href={BACK} className={btn.ghost}>
          Back to the pass
        </Link>
      </TenguScene>
    );
  }

  if (start === "1") {
    const gate = await loadGate(s, rank, Math.floor(Date.now() / 1000));
    if (!gate) notFound();
    return (
      <Player
        exercises={gate.exercises}
        finish={finishGate.bind(null, gate.testId)}
        exitHref={`/gate/${rank}`}
        title={name}
        glossary={gate.glossary}
        once
        character="tengu"
      />
    );
  }

  const [runs, unfinished] = await Promise.all([gateRuns(s, rank), leftUnfinished(s, rank)]);
  const passedBefore = runs.some((r) => r.passed);
  return (
    <TenguScene background={background} lines={lines.before}>
      {unfinished ? (
        <p className="rounded-2xl bg-white/90 px-4 py-2 font-bold text-stone-600">
          Your last test was not finished, so it does not count. A new test starts from question 1, with new questions.
        </p>
      ) : null}
      <ul className="rounded-3xl bg-white/90 p-4 text-left font-bold text-stone-600 shadow-sm ring-1 ring-stone-900/[0.06]">
        <li>{GATE_TOTAL} questions: words, grammar, reading and listening</li>
        <li>No time limit (about 10–15 minutes). Sound on.</li>
        <li>
          {GATE_PASS} right to pass{passedBefore ? " · you have passed before" : ""}
        </li>
      </ul>
      <Link href={`/gate/${rank}?start=1`} className={btn.green}>
        Take the test
      </Link>
      <Link href={BACK} className={btn.ghost}>
        Not yet
      </Link>
    </TenguScene>
  );
}
