"use client";

import { Timer, X, Zap } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Furigana } from "@/components/furigana";
import { btn } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { RewardScreens } from "@/components/play/reward";
import { Glossed } from "@/components/word-card";
import { play, preloadSounds, prepareSpeech, SOUNDS, speak } from "@/components/play/sound";
import type { Reward } from "@/lib/game";
import { SPEED_SECONDS, type SpeedQuestion } from "@/lib/lesson/speed";
import { playKey } from "@/lib/lesson/saving";

type Phase = "ready" | "playing" | "saving" | "done";

/** A minute of quick questions: tap an answer and the next one comes at once. */
export function SpeedRound({
  questions,
  finish,
  need,
}: {
  questions: SpeedQuestion[];
  finish: ((key: string, items: string[], correct: number, total: number, oks: boolean[]) => Promise<Reward | { error: string }>) | null;
  need: number;
}) {
  const [key] = useState(playKey); // (for saving it once)
  const [phase, setPhase] = useState<Phase>("ready");
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(SPEED_SECONDS);
  const [right, setRight] = useState(0);
  const [asked, setAsked] = useState<string[]>([]);
  const [oks, setOks] = useState<boolean[]>([]); // each answer right or not, in the order of `asked`
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [flash, setFlash] = useState<{ picked: number; ok: boolean } | null>(null);
  const [reward, setReward] = useState<Reward | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ends = useRef(0);

  useEffect(() => preloadSounds(SOUNDS.speed), []);

  const save = useCallback(async () => {
    if (!finish) return;
    setPhase("saving");
    setError(null);
    // (with no connection the call itself throws)
    const out = await finish(key, asked, right, asked.length, oks).catch(() => ({ error: "Could not save. Check your connection." }));
    if ("error" in out) {
      setError(out.error);
      setPhase("done");
    } else {
      setReward(out);
      setPhase("done");
    }
  }, [finish, key, asked, right, oks]);

  useEffect(() => {
    if (phase !== "playing") return;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((ends.current - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(t);
        play("done");
        void save();
      }
    }, 200);
    return () => clearInterval(t);
  }, [phase, save]);

  const q = questions[i % Math.max(1, questions.length)];
  useEffect(() => {
    if (phase === "playing" && q?.say) speak(q.say);
  }, [phase, q, i]);
  // The next word's recording is fetched while this one is answered (and the first one's before the clock starts).
  const upNext = questions[(phase === "playing" ? i + 1 : i) % Math.max(1, questions.length)]?.say;
  useEffect(() => {
    if (upNext) prepareSpeech(upNext);
  }, [upNext]);

  // The answer that was tapped goes with its question: the focus moves to the next one.
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phase === "playing" && (!document.activeElement || document.activeElement === document.body)) card.current?.focus({ preventScroll: true });
  }, [phase, i]);

  const pick = (k: number) => {
    if (phase !== "playing" || flash || !q?.options[k]) return;
    const ok = k === q.answer;
    setFlash({ picked: k, ok });
    setAsked((a) => [...a, q.code]);
    setOks((a) => [...a, ok]);
    play(ok ? "right" : "wrong");
    if (ok) {
      setRight((n) => n + 1);
      setCombo((c) => {
        setBest((b) => Math.max(b, c + 1));
        return c + 1;
      });
    } else setCombo(0);
    setTimeout(
      () => {
        setFlash(null);
        setI((n) => n + 1);
      },
      ok ? 220 : 700,
    );
  };

  // Keys 1–4 answer too: a minute is too short to go round with Tab.
  const pickNow = useRef(pick);
  pickNow.current = pick;
  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (!e.repeat && n >= 1 && n <= 4) pickNow.current(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  if (!questions.length || !finish) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
        <Mascot action="think" size={160} />
        <h1 className="text-2xl font-black">Learn a few more words first</h1>
        <p className="max-w-sm font-bold text-stone-500">Speed review uses the words from your lessons. Finish a lesson or two (at least {need} words), then come back.</p>
        <Link href="/home" className={btn.green}>
          Go to a lesson
        </Link>
      </div>
    );
  }

  if (reward) {
    return (
      <RewardScreens
        reward={reward}
        accuracy={asked.length ? Math.round((right / asked.length) * 100) : null}
        seconds={SPEED_SECONDS}
        title={`${right} right in a minute!`}
        exitHref="/practice"
      />
    );
  }

  if (phase === "ready") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 flat:gap-3 bg-gradient-to-b from-[#fff7e6] via-[#fafaf9] to-[#fafaf9] px-6 text-center">
        <Mascot action="fun" size={170} className="flat:[zoom:0.55]" />
        <div>
          <p className="text-xs font-extrabold tracking-[0.14em] text-amber-600 uppercase">Speed review</p>
          <h1 className="mt-1 text-3xl font-black">How many in {SPEED_SECONDS} seconds?</h1>
          <p className="mt-2 font-bold text-stone-500">Words from your lessons. Tap fast — a wrong answer costs a moment.</p>
          <p className="mt-1 hidden text-sm font-bold text-stone-500 [@media(hover:hover)]:block">With a keyboard: keys 1 to 4.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            ends.current = Date.now() + SPEED_SECONDS * 1000;
            setPhase("playing");
          }}
          className={`${btn.gold} w-full max-w-xs text-lg`}
        >
          <Zap className="size-5" fill="currentColor" aria-hidden /> Start
        </button>
        <Link href="/practice" className="text-sm font-extrabold text-stone-400 uppercase hover:text-stone-600">
          Not now
        </Link>
      </div>
    );
  }

  const tone = (k: number) =>
    !flash
      ? "bg-white ring-1 ring-stone-900/[0.07] shadow-[0_1px_2px_rgba(28,25,23,0.05),0_6px_16px_-10px_rgba(28,25,23,0.2)] hover:-translate-y-px active:scale-[0.98]"
      : k === q.answer
        ? "bg-emerald-50 text-emerald-700 ring-2 ring-emerald-400"
        : k === flash.picked
          ? "bg-rose-50 text-rose-600 ring-2 ring-rose-400 animate-shake"
          : "bg-white opacity-50 ring-1 ring-stone-900/[0.05]";

  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-b from-[#fff7e6] via-[#fafaf9] to-[#fafaf9]">
      <header className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 pt-6 low:pt-3">
        <Link href="/practice" aria-label="Quit" className="flex size-10 items-center justify-center rounded-full bg-white text-stone-400 shadow-sm ring-1 ring-stone-900/[0.06] hover:text-stone-700">
          <X className="size-5" strokeWidth={2.8} aria-hidden />
        </Link>
        <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-stone-900/[0.07]">
          <div
            className={`h-full rounded-full transition-[width] duration-200 ease-linear ${left <= 10 ? "bg-gradient-to-r from-rose-400 to-rose-500" : "bg-gradient-to-r from-amber-300 to-amber-500"}`}
            style={{ width: `${(left / SPEED_SECONDS) * 100}%` }}
          />
        </div>
        <span className={`flex w-14 items-center justify-end gap-1 font-black tabular-nums ${left <= 10 ? "text-rose-500" : "text-stone-600"}`}>
          <Timer className="size-4" aria-hidden />
          {left}
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 low:gap-2 low:py-2">
        <span className="sr-only" aria-live="assertive">
          {phase !== "playing" ? "Time!" : !flash ? "" : flash.ok ? "Right" : <>No: <span lang={q.optionsJa ? "ja" : undefined}>{q.options[q.answer]}</span></>}
        </span>
        <div className="flex items-center justify-between">
          <p className="text-sm font-extrabold tracking-wide text-stone-400 uppercase">
            <span className="text-2xl font-black text-stone-800 tabular-nums">{right}</span> right
          </p>
          {combo >= 3 ? <span className="animate-pop rounded-full bg-gradient-to-b from-[#ffb04d] to-[#ff7a1a] px-3 py-1 text-sm font-black text-white">{combo} in a row!</span> : null}
        </div>
        {phase === "saving" || phase === "done" ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <p className="text-4xl font-black">Time!</p>
            <p className="font-bold text-stone-500">
              {right} right of {asked.length} · best run {best}
            </p>
            {error ? (
              <>
                <p role="alert" className="font-bold text-rose-600">
                  {error}
                </p>
                <button type="button" onClick={() => void save()} className={btn.red}>
                  Try saving again
                </button>
              </>
            ) : (
              <p className="text-sm font-bold text-stone-400">Saving…</p>
            )}
          </div>
        ) : (
          <div key={i} className="animate-rise space-y-6 low:space-y-3">
            <div ref={card} tabIndex={-1} className="flex min-h-36 outline-none flex-col items-center justify-center gap-2 rounded-3xl bg-white p-6 low:min-h-24 low:p-3 text-center shadow-[0_1px_2px_rgba(28,25,23,0.05),0_12px_32px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06]">
              {q.picture ? (
                // eslint-disable-next-line @next/next/no-img-element -- small static picture
                <img src={q.picture} alt="" width={112} height={112} className="size-24 object-contain low:size-16" />
              ) : null}
              {q.prompt ? (
                q.promptJa ? (
                  <p className="jp text-3xl font-bold leading-snug low:text-2xl">
                    <Glossed text={q.prompt} mark={q.mark} reading={q.readings?.[q.prompt]} />
                  </p>
                ) : (
                  <p className="text-2xl font-extrabold low:text-xl">{q.prompt}</p>
                )
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-3">
              {q.options.map((o, k) => (
                <button
                  key={`${i}-${k}`}
                  type="button"
                  onClick={() => pick(k)}
                  className={`relative min-h-16 rounded-2xl px-3 py-3 text-[17px] low:min-h-14 low:py-2 font-bold transition duration-150 ${q.optionsJa ? "jp text-xl" : ""} ${tone(k)}`}
                >
                  <span aria-hidden className="absolute top-1 left-2 hidden text-xs font-bold text-stone-400 [@media(hover:hover)]:block">
                    {k + 1}
                  </span>
                  {q.optionsJa ? <Furigana text={o} reading={q.readings?.[o]} /> : o}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
