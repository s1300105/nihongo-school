"use client";

import { Flame, Target, Timer } from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { btn, Cucumber } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { ENDED_KEY, type Ending, endingOf, keepEnding } from "@/lib/lesson/ended";
import type { KappaAction } from "@/lib/mascot";
import { CHEERS } from "@/lib/speech";
import { play, prepareSpeech, speak, stopSpeaking } from "./sound";

/** The result kept in this tab (nothing where storage is off). */
const ended = {
  read: () => {
    try {
      return window.sessionStorage.getItem(ENDED_KEY);
    } catch {
      return null;
    }
  },
  write: (kept: string) => {
    try {
      window.sessionStorage.setItem(ENDED_KEY, kept);
    } catch {}
  },
  clear: () => {
    try {
      window.sessionStorage.removeItem(ENDED_KEY);
    } catch {}
  },
};
const thisPage = () => window.location.pathname + window.location.search;

/** The result this page was showing when it was loaded anew (lib/lesson/ended.ts): shown again, not the lesson. */
export function useEnding(): Ending | null {
  const [ending, setEnding] = useState<Ending | null>(null);
  useLayoutEffect(() => {
    const kept = endingOf(ended.read(), thisPage(), Date.now());
    if (!kept) return;
    stopSpeaking(); // (the first question may have begun to speak)
    setEnding(kept);
  }, []);
  return ending;
}

function Count({ to, ms = 700 }: { to: number; ms?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return <>{n}</>;
}

function Stat({ label, color, icon, children, delay }: { label: string; color: string; icon: React.ReactNode; children: React.ReactNode; delay: number }) {
  return (
    <div className="animate-rise @container min-w-0 max-w-40 flex-1 overflow-hidden rounded-2xl border-2 text-center" style={{ borderColor: color, animationDelay: `${delay}ms` }}>
      <p className="py-1 text-[min(0.75rem,12.5cqw)] leading-4 font-extrabold tracking-wide text-white uppercase" style={{ background: color }}>
        {label}
      </p>
      <p className="flex items-center justify-center gap-1.5 py-3 text-[min(1.5rem,23cqw)] font-black" style={{ color }}>
        {/* (in a card narrow for its text, a small phone or large letters, the number alone) */}
        <span className="hidden shrink-0 @min-[6rem]:block">{icon}</span>
        {children}
      </p>
    </div>
  );
}

type Screen = "summary" | "streak";
const MOVE: Record<Screen, KappaAction> = { summary: "spinpose", streak: "joy" };

/** How big the kappa may be drawn: smaller where the screen is short for its text (a small phone, large letters). */
function kappaSize(summary: boolean) {
  if (typeof window === "undefined") return summary ? 220 : 160;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const lines = window.innerHeight / rem; // the screen's height in rem
  return lines > 44 ? (summary ? 220 : 160) : lines > 36 ? (summary ? 170 : 130) : 100;
}

/**
 * The end of a lesson, practice or talk: what was earned, then the streak (when it grew today). Two screens at most: the
 * student wants to go on.
 */
export function RewardScreens({
  reward,
  accuracy,
  seconds,
  title,
  exitHref,
  onContinue,
  more,
  keep = false,
}: Ending & {
  /** Instead of going to `exitHref`: stay on this page (a talk on the town's map walks on). */
  onContinue?: () => void;
  // `more`: another round of the same, offered on the last screen beside going on (a review, while much is still due).
  /** Show this again if the page is loaded anew before the student goes on, for a page that would start over (useEnding). */
  keep?: boolean;
}) {
  const grew = reward.streak > reward.streak_before;
  const screens: Screen[] = grew ? ["summary", "streak"] : ["summary"];
  // What was earned and how it went, three at most: with no cucumbers this time, the streak stands in for them.
  const streak = { label: "Streak", color: "var(--color-flame)", icon: <Flame className="size-6" fill="currentColor" aria-hidden />, children: reward.streak };
  const stats = [
    reward.coins ? { label: "Cucumbers", color: "var(--color-kappa)", icon: <Cucumber className="size-6" />, children: <Count to={reward.coins} /> } : streak,
    ...(accuracy !== null ? [{ label: "Right", color: "var(--color-gold)", icon: <Target className="size-6" aria-hidden />, children: <><Count to={accuracy} />%</> }] : []),
    ...(seconds !== null
      ? [{ label: "Time", color: "var(--color-sky)", icon: <Timer className="size-6" aria-hidden />, children: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` }]
      : reward.coins
        ? [streak]
        : []),
  ];
  const [i, setI] = useState(0);
  const screen = screens[i];
  // The kappa says a short cheer on the first screen, just after the chime (a recording, with a subtitle).
  const [cheer] = useState(() => {
    const list = accuracy === 100 ? CHEERS.perfect : CHEERS.done;
    return list[Math.floor(Math.random() * list.length)];
  });
  useEffect(() => {
    play("done");
    if (i > 0) return;
    prepareSpeech(cheer[0], "aoi");
    const t = setTimeout(() => speak(cheer[0], false, "aoi"), 900);
    return () => clearTimeout(t);
  }, [i, cheer]);
  const kept = useRef({ reward, accuracy, seconds, title, exitHref, more });
  useEffect(() => {
    if (!keep) return;
    ended.write(keepEnding(thisPage(), kept.current, Date.now()));
    return ended.clear; // (gone on; a page loaded anew does not come here)
  }, [keep]);
  // The development switch would sit on Continue: it rests, as in a talk (components/dev-switch.tsx).
  useEffect(() => {
    document.body.dataset.talk = "1";
    return () => void delete document.body.dataset.talk;
  }, []);
  // Each screen's button takes the focus (the one pressed is gone), and says what the screen shows.
  const go = useRef<HTMLButtonElement & HTMLAnchorElement>(null);
  useEffect(() => go.current?.focus({ preventScroll: true }), [i]);
  const gist =
    screen === "summary"
      ? `${title} ${[accuracy !== null ? `${accuracy}% right` : "", reward.coins ? `${reward.coins} cucumbers` : ""].filter(Boolean).join(", ")}`
      : `${reward.streak} day streak!`;
  const last = i === screens.length - 1;
  const next = last ? (
    onContinue ? (
      <button type="button" ref={go} onClick={onContinue} aria-describedby="reward-gist" className={`${btn.cover} w-full sm:w-72`}>
        Continue
      </button>
    ) : (
      <Link ref={go} href={exitHref} onClick={ended.clear} aria-describedby="reward-gist" className={`${btn.cover} w-full sm:w-72`}>
        Continue
      </Link>
    )
  ) : (
    <button type="button" ref={go} onClick={() => setI(i + 1)} aria-describedby="reward-gist" className={`${btn.cover} w-full sm:w-72`}>
      Continue
    </button>
  );

  return (
    <div className={`flex flex-col items-center justify-between px-4 text-center gap-4 pt-6 flat:pt-2 ${onContinue ? "min-h-full" : "min-h-[calc(100dvh-2rem)]"}`}>
      <div className="flex w-full flex-1 flex-col items-center justify-center gap-4 sm:gap-6 flat:gap-2">
        {/* One mascot for every screen, so it stays put and changes its move. */}
        {screen === "summary" ? (
          <p className="animate-rise relative rounded-3xl bg-white px-5 py-2.5 shadow-[0_10px_28px_-12px_rgba(28,25,23,0.3)] ring-1 ring-stone-900/[0.06]" style={{ animationDelay: "800ms" }}>
            <span className="jp block text-xl font-bold">{cheer[0]}</span>
            <span className="block text-sm font-semibold text-stone-500">{cheer[1]}</span>
            <span aria-hidden className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 bg-white" />
          </p>
        ) : null}
        <Mascot action={MOVE[screen]} once then="fun" size={kappaSize(screen === "summary")} />
        {screen === "summary" ? (
          <>
            <h1 className="text-[clamp(1.4rem,7.5vw,1.875rem)] leading-tight font-black text-gold">{title}</h1>
            <div className="flex w-full max-w-md justify-center gap-3">
              {stats.map((s, n) => (
                <Stat key={s.label} {...s} delay={100 + n * 150} />
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="relative animate-pop">
              <Flame className="size-[min(10rem,24dvh)] text-flame" fill="currentColor" strokeWidth={1.2} aria-hidden />
              <span className="absolute inset-x-0 bottom-[14%] text-[clamp(1.75rem,7dvh,3rem)] leading-none font-black text-white drop-shadow">
                <Count to={reward.streak} ms={900} />
              </span>
            </div>
            <h1 className="text-[clamp(1.4rem,7.5vw,1.875rem)] leading-tight font-black text-flame">{reward.streak} day streak!</h1>
            <p className="max-w-xs font-bold text-stone-500">{reward.streak === 1 ? "Day one. Come back tomorrow to keep it going." : "Keep it going tomorrow."}</p>
          </>
        )}
      </div>
      {/* Always in view, however long the list above is (on a phone held sideways it would cover the result). */}
      <div className="sticky bottom-0 -mx-4 flex w-[calc(100%+2rem)] flex-col items-center gap-3 flat:static flat:flex-row flat:justify-center bg-linear-to-t from-[#f4ecdb] from-80% to-transparent px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <span id="reward-gist" hidden>{gist}</span>
        {next}
        {/* (a full load: the page it leads to is this one, which keeps what it started with) */}
        {last && more ? (
          <a href={more.href} onClick={ended.clear} className={`${btn.white} w-full sm:w-72`}>
            {more.label}
          </a>
        ) : null}
      </div>
    </div>
  );
}
