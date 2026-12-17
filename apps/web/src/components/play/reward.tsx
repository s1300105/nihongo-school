"use client";

import { Flame, Target, Timer, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { btn, Cucumber, Ring } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import type { Reward } from "@/lib/game";
import type { KappaAction } from "@/lib/mascot";
import { CHEERS } from "@/lib/speech";
import { play, speak } from "./sound";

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
    <div className="animate-rise overflow-hidden rounded-2xl border-2 text-center" style={{ borderColor: color, animationDelay: `${delay}ms` }}>
      <p className="py-1 text-xs font-extrabold tracking-wider text-white uppercase" style={{ background: color }}>
        {label}
      </p>
      <p className="flex items-center justify-center gap-1.5 py-3 text-2xl font-black" style={{ color }}>
        {icon}
        {children}
      </p>
    </div>
  );
}

type Screen = "summary" | "streak" | "goal" | "achievements";
const MOVE: Record<Screen, KappaAction> = { summary: "spinpose", streak: "joy", goal: "twirl", achievements: "mie" };

/**
 * The end of a lesson, practice or talk: what was earned, then the streak (when it grew today), the daily goal
 * (when it was just met) and new achievements, one screen each.
 */
export function RewardScreens({
  reward,
  accuracy,
  seconds,
  title,
  exitHref,
  onContinue,
}: {
  reward: Reward;
  accuracy: number | null;
  seconds: number | null;
  title: string;
  exitHref: string;
  /** Instead of going to `exitHref`: stay on this page (a talk on the town's map walks on). */
  onContinue?: () => void;
}) {
  const screens: Screen[] = [
    "summary",
    ...(reward.streak > reward.streak_before ? (["streak"] as const) : []),
    ...(reward.today_xp >= reward.daily_goal && reward.today_xp - reward.xp < reward.daily_goal ? (["goal"] as const) : []),
    ...(reward.achievements.length ? (["achievements"] as const) : []),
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
    const t = setTimeout(() => speak(cheer[0], false, "aoi"), 900);
    return () => clearTimeout(t);
  }, [i, cheer]);
  const last = i === screens.length - 1;
  const next = last ? (
    onContinue ? (
      <button type="button" onClick={onContinue} className={`${btn.green} w-full sm:w-72`} autoFocus>
        Continue
      </button>
    ) : (
      <Link href={exitHref} className={`${btn.green} w-full sm:w-72`}>
        Continue
      </Link>
    )
  ) : (
    <button type="button" onClick={() => setI(i + 1)} className={`${btn.green} w-full sm:w-72`} autoFocus>
      Continue
    </button>
  );

  return (
    <div className="flex min-h-[calc(100dvh-2rem)] flex-col items-center justify-between gap-8 px-4 py-8 text-center">
      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        {/* One mascot for every screen, so it stays put and changes its move. */}
        {screen === "summary" ? (
          <p className="animate-rise relative rounded-3xl bg-white px-5 py-2.5 shadow-[0_10px_28px_-12px_rgba(28,25,23,0.3)] ring-1 ring-stone-900/[0.06]" style={{ animationDelay: "800ms" }}>
            <span className="jp block text-xl font-bold">{cheer[0]}</span>
            <span className="block text-sm font-semibold text-stone-500">{cheer[1]}</span>
            <span aria-hidden className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 bg-white" />
          </p>
        ) : null}
        <Mascot action={MOVE[screen]} once then="fun" size={screen === "summary" ? 220 : 160} />
        {screen === "summary" ? (
          <>
            <h1 className="text-3xl font-black text-xp">{title}</h1>
            <div className="grid w-full max-w-md grid-cols-3 gap-3">
              <Stat label="XP" color="var(--color-xp)" icon={<Zap className="size-6" fill="currentColor" aria-hidden />} delay={100}>
                <Count to={reward.xp} />
              </Stat>
              {accuracy !== null ? (
                <Stat label="Right" color="var(--color-kappa)" icon={<Target className="size-6" aria-hidden />} delay={250}>
                  <Count to={accuracy} />%
                </Stat>
              ) : (
                <Stat label="Cucumbers" color="var(--color-kappa)" icon={<Cucumber className="size-6" />} delay={250}>
                  <Count to={reward.coins} />
                </Stat>
              )}
              {seconds !== null ? (
                <Stat label="Time" color="var(--color-sky)" icon={<Timer className="size-6" aria-hidden />} delay={400}>
                  {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
                </Stat>
              ) : (
                <Stat label="Streak" color="var(--color-flame)" icon={<Flame className="size-6" fill="currentColor" aria-hidden />} delay={400}>
                  {reward.streak}
                </Stat>
              )}
            </div>
            {reward.coins && accuracy !== null ? (
              <p className="animate-rise flex items-center gap-2 rounded-2xl bg-kappa-soft px-4 py-2 font-extrabold text-kappa-strong" style={{ animationDelay: "550ms" }}>
                <Cucumber className="size-6" /> +{reward.coins}
              </p>
            ) : null}
          </>
        ) : screen === "streak" ? (
          <>
            <div className="relative animate-pop">
              <Flame className="size-40 text-flame" fill="currentColor" strokeWidth={1.2} aria-hidden />
              <span className="absolute inset-x-0 bottom-6 text-5xl font-black text-white drop-shadow">
                <Count to={reward.streak} ms={900} />
              </span>
            </div>
            <h1 className="text-3xl font-black text-flame">{reward.streak} day streak!</h1>
            <p className="max-w-xs font-bold text-stone-500">{reward.streak === 1 ? "Day one. Come back tomorrow to keep it going." : "Keep it going tomorrow."}</p>
          </>
        ) : screen === "goal" ? (
          <>
            <Ring value={1} max={1} size={150} stroke={14}>
              <Zap className="size-16 text-xp" fill="currentColor" aria-hidden />
            </Ring>
            <h1 className="text-3xl font-black text-xp">Daily goal done!</h1>
            <p className="font-bold text-stone-500">
              {reward.today_xp} / {reward.daily_goal} XP today
            </p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-black">Achievement unlocked!</h1>
            <ul className="w-full max-w-sm space-y-3">
              {reward.achievements.map((a, n) => (
                <li key={a.key} className="animate-rise flex items-center gap-4 rounded-2xl border-2 border-xp bg-amber-50 p-4 text-left" style={{ animationDelay: `${n * 150}ms` }}>
                  <span className="flex size-12 items-center justify-center rounded-xl bg-xp text-lg font-black text-amber-950">{a.level}</span>
                  <span>
                    <span className="block text-lg font-black">{a.title}</span>
                    <span className="block text-sm font-bold text-stone-500">Level {a.level}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {next}
    </div>
  );
}
