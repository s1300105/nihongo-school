"use client";

import { Pencil } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Mascot, MascotSays, prefetchMascot } from "@/components/mascot";
import type { Exercise } from "@/lib/lesson/build";
import { CAUGHT, FINALE, FIXED, LAST, lineOf, posesOf, START, WAITING, type Pose, type Progress } from "@/lib/lesson/kappa-mood";
import { useRuby, useRubyPieces } from "./script";
import { play } from "./sound";
import { HearIt, optionClass, TAG, WOOD, type Answer } from "./views";

type Fix = Extract<Exercise, { kind: "fix" }>;
/** Kappa writes the sentence, hands it in (sure it is perfect), then the student checks it. */
type Phase = "writing" | "handing" | "check";

const PROUD = [
  "Done! Perfect, as always!",
  "Finished! Not one mistake this time, I'm sure!",
  "Easy! I bet you can't find a single mistake.",
  "Here! My best Japanese ever!",
];

/** How wide Kappa is drawn beside his page. */
export const KAPPA_SIZE = 92;

const hash = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The clip of Kappa writing his homework and handing it in (tools/movies/homework.sh makes it). */
const INTRO = { src: "/movies/kappa-homework.mp4", poster: "/movies/kappa-homework.jpg" };
/** Moments of the clip (seconds) and their sounds: the pencil starts, Kappa preens, the notebook comes forward. */
const INTRO_CUES = [
  [0.4, "scribble"],
  [2.45, "sparkle"],
  [3.2, "swish"],
] as const;

/**
 * Before the first homework sentence, once: Kappa writes his homework at full speed, is very pleased with himself
 * and pushes the notebook toward the student. A tap or a key skips it; it is not shown to people who ask for less
 * motion, and a clip that cannot play is skipped. Then it fades into the first sentence.
 */
export function HomeworkIntro({ onDone }: { onDone: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [mounted, setMounted] = useState(false);
  const over = useRef(false);
  const stops = useRef<(() => void)[]>([]);
  const done = useRef(onDone);
  done.current = onDone;
  const finish = useCallback((fade = true) => {
    if (over.current) return;
    over.current = true;
    stops.current.forEach((stop) => stop());
    video.current?.pause();
    if (!fade) return done.current();
    setLeaving(true);
    setTimeout(() => done.current(), 450);
  }, []);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!mounted) return;
    if (reducedMotion()) return finish(false);
    const v = video.current;
    if (!v) return finish(false);
    let cue = 0;
    let frame = 0;
    const tick = () => {
      for (; cue < INTRO_CUES.length && v.currentTime >= INTRO_CUES[cue][0]; cue++) stops.current.push(play(INTRO_CUES[cue][1]));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    v.play().catch(() => finish(false));
    // On a slow connection the first question does not wait for it.
    const late = setTimeout(() => v.currentTime === 0 && finish(), 3000);
    const stalled = setTimeout(() => finish(), 9000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(late);
      clearTimeout(stalled);
      window.removeEventListener("keydown", onKey);
      stops.current.forEach((stop) => stop());
    };
  }, [mounted, finish]);
  if (!mounted) return null;
  // Over the whole page (a portal, so the lesson's own animation cannot move it), on the colour the clip is made on.
  return createPortal(
    <div
      onClick={() => finish()}
      className={`fixed inset-0 z-40 flex cursor-pointer flex-col items-center justify-center bg-[#f4ecdb] px-4 transition-opacity duration-[450ms] ${leaving ? "opacity-0" : "opacity-100"}`}
    >
      <video
        ref={video}
        src={INTRO.src}
        poster={INTRO.poster}
        muted
        playsInline
        preload="auto"
        onEnded={() => setTimeout(() => finish(), 350)}
        aria-label="Kappa writes his homework and hands it to you"
        // edges faded into the page, so the clip has no visible box (and the table it stands on fades out below)
        style={{
          maskImage: "linear-gradient(to right, transparent, black 7%, black 93%, transparent), linear-gradient(to bottom, transparent, black 3%, black 80%, transparent)",
          maskComposite: "intersect",
          WebkitMaskImage: "linear-gradient(to right, transparent, black 7%, black 93%, transparent), linear-gradient(to bottom, transparent, black 3%, black 80%, transparent)",
          WebkitMaskComposite: "source-in",
        }}
        className="aspect-[4/3] w-full max-w-[640px]"
      />
      <p className="mt-3 text-sm font-semibold text-stone-400">Tap to skip</p>
    </div>,
    document.body,
  );
}

/**
 * Kappa over his page, with what he says. When the answer is checked with him scrolled out of sight (down at the
 * sentences to pick from), he takes it in the bar at the bottom instead, beside the result: his move plays only once.
 * The bar has a place for him (`data-kappa`; another one over the button on a phone held sideways, where the bar is
 * low) and one for his words (`data-kappa-words`). When the phone is turned he goes to the other place, and only stands
 * there: his move is made.
 */
export function KappaSays({ kappa, checked }: { kappa: Pose & { say: string; sub?: string }; checked: boolean }) {
  const home = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState<{ place: Element; words: Element; turned?: boolean } | null>(null);
  useLayoutEffect(() => {
    if (!checked) return setBar(null);
    const box = home.current?.getBoundingClientRect();
    const placeNow = () => [...document.querySelectorAll("[data-kappa]")].find((e) => e.getClientRects().length);
    const place = placeNow();
    const words = document.querySelector("[data-kappa-words]");
    if (!(box && box.top < -box.height / 4 && place && words)) return;
    setBar({ place, words });
    const onTurn = () => {
      const now = placeNow();
      if (now) setBar((b) => (b && b.place !== now ? { ...b, place: now, turned: true } : b));
    };
    window.addEventListener("resize", onTurn);
    return () => window.removeEventListener("resize", onTurn);
  }, [checked]);
  const { action, once, then, say, sub } = kappa;
  return (
    <div ref={home}>
      <MascotSays action={bar ? "idle" : action} once={bar ? false : once} then={then} size={KAPPA_SIZE} className={bar ? "invisible" : ""}>
        <span key={say} className="animate-rise block text-lg font-black text-stone-800">{say}</span>
        {sub ? <span className="block text-sm font-semibold text-stone-500">{sub}</span> : null}
      </MascotSays>
      {bar ? createPortal(<Mascot action={bar.turned ? (then ?? "idle") : action} once={once && !bar.turned} then={then} size={KAPPA_SIZE} className="[zoom:0.85] flat:[zoom:0.6]" />, bar.place) : null}
      {bar ? createPortal(<span className="block text-sm font-bold text-stone-600">Kappa: “{say}”</span>, bar.words) : null}
    </div>
  );
}

/** A red pen circle around a piece, drawn in one stroke. */
export function PenCircle({ color = "#e11d48" }: { color?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 40" preserveAspectRatio="none" className="pointer-events-none absolute -inset-x-2.5 -inset-y-2 h-[calc(100%+16px)] w-[calc(100%+20px)] overflow-visible">
      <path
        d="M 10 24 C 4 8, 90 0, 96 17 C 101 33, 18 42, 5 27 C 0 19, 22 7, 46 6"
        pathLength={1}
        fill="none"
        stroke={color}
        strokeWidth={2.6}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className="animate-draw"
      />
    </svg>
  );
}

/** はなまる: the flower circle a Japanese teacher draws on good work, a spiral inside a ring of petals. */
export function Hanamaru() {
  const d = useMemo(() => {
    const spiral: string[] = [];
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2 * 3;
      const r = 3 + (i / 120) * 16;
      spiral.push(`${i ? "L" : "M"} ${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`);
    }
    const petals: string[] = [];
    const n = 9;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      const p = (x: number) => (50 + 28 * Math.cos(a + x)).toFixed(1) + " " + (50 + 28 * Math.sin(a + x)).toFixed(1);
      const c = (50 + 40 * Math.cos(a - Math.PI / n)).toFixed(1) + " " + (50 + 40 * Math.sin(a - Math.PI / n)).toFixed(1);
      petals.push(k ? `Q ${c} ${p(0)}` : `M ${p(0)}`);
    }
    return [spiral.join(" "), petals.join(" ")];
  }, []);
  return (
    <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute -top-5 -right-3 size-24 sm:size-28">
      {/* (turned inside its box: a turned box has corners that stick out of a narrow page and let it scroll sideways) */}
      <g transform="rotate(-12 50 50)">
        {d.map((path, i) => (
          <path key={i} d={path} pathLength={1} fill="none" stroke="#e11d48" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className="animate-draw" style={{ animationDelay: `${i * 450}ms` }} />
        ))}
      </g>
    </svg>
  );
}

/**
 * Kappa's homework: Kappa writes a sentence and hands it in, sure it is perfect. The student picks the right sentence
 * among three, each with the changed piece marked: the right correction, a wrong one, and Kappa's sentence as it is.
 * For items the student knows well (`x.grade`), the student first marks the sentence right (○) or wrong (✗); Kappa
 * now and then hands in the right sentence, and after ✗ the student picks the right correction of two. After
 * checking, the red pen corrects the page and the reason is shown in a line. How Kappa takes it changes as the notebook
 * goes on (`progress`, lib/lesson/kappa-mood.ts).
 */
export function FixView({ x, checked, onAnswer, progress = START }: { x: Fix; checked: boolean; onAnswer: (a: Answer) => void; progress?: Progress }) {
  const ruby = useRuby();
  const pieces = useRubyPieces();
  const [phase, setPhase] = useState<Phase>("writing");
  const [verdict, setVerdict] = useState<"ok" | "wrong" | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const handedRight = !!x.grade?.handedRight;
  // The sentence Kappa hands in: his own, or (now and then, when marking first) the right one.
  const handed = useMemo(() => x.parts.map((p, i) => (handedRight && i === x.wrong ? { ...p, text: x.fix } : p)), [x.parts, x.wrong, x.fix, handedRight]);
  const shown = useMemo(() => {
    const textOf = (parts: typeof handed) => parts.map((p) => p.text).join("");
    return handed.map((p, i) => pieces(p.text, { before: textOf(handed.slice(0, i)), after: textOf(handed.slice(i + 1)) }));
  }, [handed, pieces]);
  const lettersIn = (of: (typeof shown)[number]) => of.reduce((n, p) => n + p.text.length, 0);
  const total = shown.reduce((n, p) => n + lettersIn(p), 0);
  const [written, setWritten] = useState(0);
  const line = hash(x.right);
  // The sentences to pick from: all three, or after ✗ only the two that change Kappa's sentence.
  const options = useMemo(() => (x.grade ? x.options.filter((o) => !o.asIs) : x.options), [x.grade, x.options]);
  const answer = options.findIndex((o) => !o.asIs && o.piece === x.fix);
  const before = x.parts.slice(0, x.wrong).map((p) => p.text).join("");
  const after = x.parts.slice(x.wrong + 1).map((p) => p.text).join("");
  const picking = phase === "check" && (!x.grade || (verdict === "wrong" && !handedRight));

  // Writing: a letter at a time; then Kappa hands it in; then it is the student's turn.
  useEffect(() => {
    if (phase !== "writing") return;
    if (written >= total) {
      const t = setTimeout(() => {
        setPhase("handing");
        play("tap");
      }, 350);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setWritten((n) => n + 1), Math.min(110, Math.max(45, 1400 / total)));
    return () => clearTimeout(t);
  }, [phase, written, total]);
  useEffect(() => {
    if (phase !== "handing") return;
    const t = setTimeout(() => setPhase("check"), 1100);
    return () => clearTimeout(t);
  }, [phase]);
  const skip = () => {
    if (phase === "check") return;
    setWritten(total);
    setPhase("check");
  };
  // For people who ask for less motion, the page is handed in already written.
  useEffect(() => {
    if (!reducedMotion()) return;
    setWritten(total);
    setPhase("check");
  }, [total]);

  const ready = phase === "check" && (verdict === "ok" || (verdict === "wrong" && handedRight) || picked !== null);
  const right = x.grade ? (handedRight ? verdict === "ok" : verdict === "wrong" && picked === answer) : picked === answer;
  useEffect(() => {
    onAnswer({ ready, right, correct: x.right });
  }, [ready, right, x.right, onAnswer]);

  const mark = (v: "ok" | "wrong") => {
    if (checked || phase !== "check") return;
    setVerdict(v);
    setPicked(null);
    play("tap");
  };
  const pick = (i: number) => {
    if (checked || !picking) return;
    setPicked(i);
    play("tap");
  };
  // Keys: 1/2 (or O/X) mark the sentence; then the number keys pick a sentence.
  useEffect(() => {
    if (checked || phase !== "check") return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (x.grade && verdict === null) {
        if (k === "1" || k === "o") mark("ok");
        else if (k === "2" || k === "x") mark("wrong");
        return;
      }
      const n = Number(k);
      if (n >= 1 && n <= options.length) pick(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const won = checked && right;
  const { mood, last } = progress;
  const poses = posesOf(progress);
  // The answer that is likely next: only that one reaction is fetched ahead.
  const next = last ? poses.finale.action : poses.fixed.action;
  useEffect(() => prefetchMascot("kappa", [next], KAPPA_SIZE), [next]);
  const kappa: Pose & { say: string; sub?: string } = checked
    ? won && last
      ? { ...poses.finale, say: LAST.right }
      : won
        ? handedRight
          ? { action: "mie", once: true, then: "proud", say: "See? Perfect this time!" }
          : { ...poses.fixed, say: lineOf(FIXED[mood], line) }
        : handedRight && verdict === "wrong"
          ? { action: "shake", once: true, then: "idle", say: "Hey! It was right this time!" }
          : last
            ? { ...FINALE.wrong, say: LAST.wrong, sub: "Read the reason once more." }
            : { action: "think", say: "Hmm… so that's how it goes.", sub: "Read the reason once more." }
    : phase === "writing"
      ? { action: "think", say: "Homework time… let me write it down." }
      : verdict === "wrong" && !handedRight
        ? { ...poses.caught, say: CAUGHT[mood], sub: "Then which one is right?" }
        : { ...poses.wait, say: lineOf(mood === "sure" ? PROUD : WAITING[mood], line), sub: phase === "check" ? (x.grade ? "Is it right, teacher?" : "Which one is right, teacher?") : undefined };

  /** One of the sentences to pick from, with the piece that differs from Kappa's marked. */
  const option = (o: { piece: string; asIs?: boolean }, i: number) => {
    const state = checked ? (i === answer ? "right" : i === picked ? "wrong" : "idle") : i === picked ? "picked" : "idle";
    const tone = state === "right" ? "bg-emerald-200/80 text-emerald-900" : state === "wrong" ? "bg-rose-200/80 text-rose-900" : "bg-amber-200/70 text-amber-950";
    return (
      <li key={i}>
        <button type="button" disabled={checked} onClick={() => pick(i)} aria-pressed={i === picked} className={optionClass(state)}>
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-stone-900/[0.05] text-xs font-extrabold text-stone-400">{i + 1}</span>
          <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="jp text-xl leading-snug">
              {ruby(before, { after: o.piece + after })}
              {o.piece ? <span className={`mx-px rounded-md px-1 font-black ${tone}`}>{ruby(o.piece, { before, after })}</span> : null}
              {ruby(after, { before: before + o.piece })}
            </span>
            {o.asIs ? <span className="text-xs font-extrabold tracking-wide text-stone-400 uppercase">Kappa&apos;s, as it is</span> : null}
          </span>
        </button>
      </li>
    );
  };

  const deleted = x.fix === "";
  let count = 0; // letters drawn so far, across the pieces
  return (
    <div className="space-y-5 flat:space-y-3">
      <KappaSays kappa={kappa} checked={checked} />

      {/* Kappa's notebook page: small and tilted by Kappa while written, then handed over to the student. */}
      <div
        onClick={skip}
        className={`relative origin-bottom-left rounded-[1.4rem] bg-[#fffdf5] px-6 pt-5 pb-4 pl-10 shadow-[0_2px_4px_rgba(28,25,23,0.06),0_18px_40px_-18px_rgba(28,25,23,0.35)] ring-1 ring-amber-900/10 transition-transform duration-700 ease-[cubic-bezier(0.34,1.4,0.64,1)] ${
          phase === "writing" ? "translate-x-[-4%] translate-y-1 scale-[0.93] -rotate-3 cursor-pointer" : "rotate-[-0.6deg]"
        }`}
      >
        {/* ruled lines and the red margin */}
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[1.4rem] bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_calc(2.75rem-1px),#dbe7f3_calc(2.75rem-1px),#dbe7f3_2.75rem)] bg-[position:0_0.9rem]" />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-6 w-px bg-rose-300/80" />
        {won ? <Hanamaru /> : null}
        <p className="relative mb-1 text-xs font-extrabold tracking-[0.14em] text-amber-700/80 uppercase">Kappa&apos;s homework</p>
        {/* (drawn a letter at a time: a screen reader gets the sentence whole) */}
        <p lang="ja" className="sr-only select-none">{handed.map((p) => p.text).join("")}</p>
        <p aria-hidden className="jp relative pt-7 pb-1 text-2xl leading-[2.75rem] [line-break:strict]">
          {handed.map((p, i) => {
            const from = count;
            count += lettersIn(shown[i]);
            const pen = phase === "writing" && written >= from && written < count + (i === handed.length - 1 ? 1 : 0);
            // After checking, the red pen corrects Kappa's mistake (when he made one).
            const corrected = checked && !handedRight && i === x.wrong;
            return (
              // (the correction stands over the piece in one box, so they go to the next line together, and a
              // long one takes a second line of its own; the margin gives back the empty part of the line above)
              <span key={i} className={corrected && !deleted ? "-mt-2.5 inline-block max-w-full text-center" : ""}>
                {corrected && !deleted ? <span className="animate-pop block px-1 text-xl leading-7 font-black text-rose-600">{ruby(x.fix, { before, after })}</span> : null}
                <span className={`relative px-0.5 ${corrected ? "inline-block leading-8 text-rose-600/70 line-through decoration-rose-500 decoration-2" : ""}`}>
                  {shown[i].map((piece, k) => {
                    const start = from + lettersIn(shown[i].slice(0, k));
                    const inkOf = (n: number) => `transition-opacity duration-150 ${n < written ? "opacity-100" : "opacity-0"}`;
                    const letters = [...piece.text].map((ch, n) => (
                      <span key={n} className={inkOf(start + n)}>
                        {ch}
                      </span>
                    ));
                    // (furigana comes in once its last kanji is written, and leaves its place to the correction)
                    return piece.ruby ? (
                      <ruby key={k}>
                        {letters}
                        <rt className={corrected ? "invisible" : inkOf(start + letters.length - 1)}>
                          {piece.ruby}
                        </rt>
                      </ruby>
                    ) : (
                      <span key={k}>{letters}</span>
                    );
                  })}
                  {pen ? (
                    <span aria-hidden className="relative inline-block w-0 align-top">
                      <Pencil className="absolute -top-4 left-0.5 size-5 -rotate-12 animate-scribble text-amber-600" />
                    </span>
                  ) : null}
                  {corrected ? <PenCircle /> : null}
                </span>
              </span>
            );
          })}
        </p>
        <p className={`relative mt-2 text-sm font-semibold text-stone-600 transition-opacity duration-500 ${phase === "writing" ? "opacity-0" : "opacity-100"}`}>
          Kappa wanted to say: <span className="block text-lg leading-snug font-bold text-stone-800">{x.en}</span>
        </p>
      </div>

      {phase === "writing" ? <p className="text-center text-sm font-bold text-stone-400">Tap the page to skip</p> : null}

      {/* Marking first: is Kappa's sentence right? */}
      {phase === "check" && x.grade ? (
        <div className="animate-rise grid grid-cols-2 gap-3" role="group" aria-label="Is Kappa's sentence right?">
          {(
            [
              ["ok", "○", "It's right"],
              ["wrong", "✕", "Has a mistake"],
            ] as const
          ).map(([v, sign, label]) => {
            const on = verdict === v;
            const truth = checked && (v === "ok") === handedRight;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                disabled={checked}
                onClick={() => mark(v)}
                className={`flex items-center justify-center gap-2 ${TAG} px-3 py-3.5 text-base font-black whitespace-nowrap transition sm:gap-2.5 sm:px-4 sm:text-[17px] ${
                  WOOD[truth ? "right" : on ? (checked ? "wrong" : "picked") : "idle"]
                }`}
              >
                <span className={`text-2xl leading-none ${v === "ok" ? "text-emerald-500" : "text-rose-500"}`}>{sign}</span>
                {label}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Pick the right sentence. */}
      {picking ? (
        <div className="animate-rise space-y-3">
          <p className="font-black text-stone-700">{x.grade ? "Which correction is right?" : "Which sentence is right?"}</p>
          <ul className="grid gap-3">{options.map(option)}</ul>
        </div>
      ) : null}

      {checked ? <HearIt text={x.say} /> : null}

      {checked ? (
        <div className="animate-rise rounded-2xl bg-emerald-50/70 px-4 py-3 ring-1 ring-emerald-200">
          {handedRight ? <p className="text-sm font-extrabold text-emerald-700">Kappa got this one right.</p> : null}
          <p className="jp text-xl font-bold text-emerald-800">{ruby(x.right)}</p>
          <p className="text-sm font-semibold text-emerald-900/80">{x.why}</p>
        </div>
      ) : null}
    </div>
  );
}
