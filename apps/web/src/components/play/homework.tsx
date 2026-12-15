"use client";

import { Pencil } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MascotSays } from "@/components/mascot";
import type { KappaAction } from "@/lib/mascot";
import type { Exercise } from "@/lib/lesson/build";
import { useShow } from "./script";
import { play, speak } from "./sound";
import type { Answer } from "./views";

type Fix = Extract<Exercise, { kind: "fix" }>;
/** Kappa writes the sentence, hands it in (sure it is perfect), then the student checks it. */
type Phase = "writing" | "handing" | "check";

const PROUD = [
  "Done! Perfect, as always!",
  "Finished! Not one mistake this time, I'm sure!",
  "Easy! I bet you can't find a single mistake.",
  "Here! My best Japanese ever!",
];
const THANKS = ["Eh?! You're right… Thank you, teacher!", "Oh no, you found it! I'll remember that.", "Ah… so that's my mistake. Thanks!"];

/** The colours of the blanks of a reason, first and second. */
const BLANK = [
  { badge: "bg-sky-500", fill: "bg-sky-100", ink: "text-sky-900", ring: "ring-sky-400", line: "border-sky-400" },
  { badge: "bg-amber-500", fill: "bg-amber-100", ink: "text-amber-900", ring: "ring-amber-400", line: "border-amber-400" },
];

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
      className={`fixed inset-0 z-40 flex cursor-pointer flex-col items-center justify-center bg-[#effaf4] px-4 transition-opacity duration-[450ms] ${leaving ? "opacity-0" : "opacity-100"}`}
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

/** A red pen circle around a piece, drawn in one stroke. */
function PenCircle() {
  return (
    <svg aria-hidden viewBox="0 0 100 40" preserveAspectRatio="none" className="pointer-events-none absolute -inset-x-2.5 -inset-y-2 h-[calc(100%+16px)] w-[calc(100%+20px)] overflow-visible">
      <path
        d="M 10 24 C 4 8, 90 0, 96 17 C 101 33, 18 42, 5 27 C 0 19, 22 7, 46 6"
        pathLength={1}
        fill="none"
        stroke="#e11d48"
        strokeWidth={2.6}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className="animate-draw"
      />
    </svg>
  );
}

/** はなまる: the flower circle a Japanese teacher draws on good work, a spiral inside a ring of petals. */
function Hanamaru() {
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
    <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute -top-5 -right-3 size-24 rotate-[-12deg] sm:size-28">
      {d.map((path, i) => (
        <path key={i} d={path} pathLength={1} fill="none" stroke="#e11d48" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className="animate-draw" style={{ animationDelay: `${i * 450}ms` }} />
      ))}
    </svg>
  );
}

/**
 * Kappa's homework: Kappa writes a sentence (one mistake in it) and hands it in, sure it is perfect. The student
 * taps the mistake with a red pen (Kappa writes the right piece above it), then says why the right piece is right:
 * fills the one or two blanks of the reason the right piece is right. Right only when the first tap found the
 * mistake and every blank is right.
 */
export function FixView({ x, checked, onAnswer }: { x: Fix; checked: boolean; onAnswer: (a: Answer) => void }) {
  const show = useShow();
  const [phase, setPhase] = useState<Phase>("writing");
  const [found, setFound] = useState(false);
  const [slips, setSlips] = useState<number[]>([]); // pieces tapped that were right all along
  const [shake, setShake] = useState<number | null>(null);
  const blanks = useMemo(() => x.reason.flatMap((p, i) => ("options" in p ? [{ at: i, options: p.options, answer: p.answer }] : [])), [x.reason]);
  const [chosen, setChosen] = useState<(number | null)[]>(() => blanks.map(() => null));
  const shown = useMemo(() => x.parts.map((p) => [...show(p.text)]), [x.parts, show]);
  const total = shown.reduce((n, p) => n + p.length, 0);
  const [written, setWritten] = useState(0);
  const line = hash(x.right);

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
  useEffect(() => {
    if (shake === null) return;
    const t = setTimeout(() => setShake(null), 500);
    return () => clearTimeout(t);
  }, [shake]);

  const filled = chosen.every((c) => c !== null);
  const blanksRight = blanks.every((b, k) => chosen[k] === b.answer);
  useEffect(() => {
    onAnswer({ ready: phase === "check" && found && filled, right: slips.length === 0 && blanksRight, correct: x.right });
  }, [phase, found, filled, slips.length, blanksRight, x.right, onAnswer]);
  useEffect(() => {
    if (checked) speak(x.say);
  }, [checked, x.say]);

  const choose = (k: number, o: number) => {
    if (checked) return;
    setChosen((c) => c.map((v, j) => (j === k ? (v === o ? null : o) : v)));
    play("tap");
  };
  // Number keys pick the choices in order (1, 2 for the first blank, then on), once the mistake is found.
  useEffect(() => {
    if (checked || !found) return;
    const keys = blanks.flatMap((b, k) => b.options.map((_, o) => [k, o] as const));
    const onKey = (e: KeyboardEvent) => {
      const hit = keys[Number(e.key) - 1];
      if (hit) choose(hit[0], hit[1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [checked, found, blanks]);

  const tap = (i: number) => {
    if (found || checked) return;
    if (i === x.wrong) {
      setFound(true);
      play("tap");
      return;
    }
    // A right piece: Kappa says so; after two such taps the mistake is shown.
    const next = slips.includes(i) ? slips : [...slips, i];
    setSlips(next);
    setShake(i);
    play("wrong");
    if (next.length >= 2) setFound(true);
  };

  const deleted = x.fix === "";
  const wrongText = x.parts[x.wrong].text;
  const right = checked && slips.length === 0 && blanksRight;
  const kappa: { action: KappaAction; once?: boolean; then?: KappaAction; say: string; sub?: string } = checked
    ? right
      ? { action: "surprise", once: true, then: "nod", say: THANKS[line % THANKS.length] }
      : { action: "think", say: "Hmm… so that's why.", sub: "Read the reason once more." }
    : phase === "writing"
      ? { action: "think", say: "Homework time… let me write it down." }
      : found
        ? slips.length >= 2
          ? { action: "sad", say: "Oh… it was this part!", sub: "So why is it this way?" }
          : { action: "surprise", once: true, then: "think", say: "Eh?! That part is wrong?", sub: "But why? Tell me!" }
        : slips.length
          ? { action: "shake", once: true, then: "idle", say: "That part looks right to me!", sub: "Look again, teacher." }
          : { action: "mie", once: true, then: "idle", say: PROUD[line % PROUD.length], sub: phase === "check" ? "Can you check it, teacher?" : undefined };

  /** A blank of the reason, inline in its sentence: its number while empty, then the choice put there. */
  const slot = (k: number) => {
    const b = blanks[k];
    const c = chosen[k];
    const tone = BLANK[k % BLANK.length];
    const look = !checked
      ? c === null
        ? `border-b-2 border-dashed ${tone.line} text-stone-400`
        : `${tone.fill} ${tone.ink}`
      : c === b.answer
        ? "bg-emerald-100 text-emerald-900"
        : "animate-shake bg-rose-100 text-rose-800 line-through decoration-rose-400";
    return (
      <span key={`b${k}`} className={`mx-0.5 rounded-md px-1.5 py-0.5 font-extrabold [box-decoration-break:clone] ${look}`}>
        <span className={`mr-1 inline-grid size-5 place-items-center rounded-full align-[0.1em] text-[11px] font-black text-white ${checked ? (c === b.answer ? "bg-emerald-500" : "bg-rose-400") : tone.badge}`}>{k + 1}</span>
        {c === null ? "\u2003\u2003\u2003" : b.options[c]}
      </span>
    );
  };

  let count = 0; // letters drawn so far, across the pieces
  return (
    <div className="space-y-5">
      <MascotSays action={kappa.action} once={kappa.once} then={kappa.then} size={92}>
        <span key={kappa.say} className="animate-rise block text-lg font-black text-stone-800">{kappa.say}</span>
        {kappa.sub ? <span className="block text-sm font-semibold text-stone-500">{kappa.sub}</span> : null}
      </MascotSays>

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
        {right ? <Hanamaru /> : null}
        <p className="relative mb-1 text-xs font-extrabold tracking-[0.14em] text-amber-700/80 uppercase">Kappa&apos;s homework</p>
        <p className="jp relative flex flex-wrap items-center gap-y-5 pt-5 pb-1 text-2xl">
          {x.parts.map((p, i) => {
            const letters = shown[i];
            const from = count;
            count += letters.length;
            const pen = phase === "writing" && written >= from && written < count + (i === x.parts.length - 1 ? 1 : 0);
            const text = letters.map((ch, k) => (
              <span key={k} className={`transition-opacity duration-150 ${from + k < written ? "opacity-100" : "opacity-0"}`}>
                {ch}
              </span>
            ));
            const penMark = pen ? (
              <span aria-hidden className="relative inline-block w-0 align-top">
                <Pencil className="absolute -top-4 left-0.5 size-5 -rotate-12 animate-scribble text-amber-600" />
              </span>
            ) : null;
            if (!p.tile)
              return (
                <span key={i} className="relative">
                  {text}
                  {penMark}
                </span>
              );
            const isWrong = found && i === x.wrong;
            const slip = slips.includes(i);
            return (
              <button
                key={i}
                type="button"
                disabled={phase !== "check" || found || checked}
                aria-label={phase === "check" && !found ? `Mark ${show(p.text)} as the mistake` : undefined}
                onClick={() => tap(i)}
                className={`relative rounded-lg px-1 py-0.5 transition ${shake === i ? "animate-shake" : ""} ${
                  isWrong ? "text-rose-600/70 line-through decoration-rose-500 decoration-2" : slip ? "text-stone-400" : phase === "check" && !found ? "hover:bg-amber-100/70" : ""
                }`}
              >
                {text}
                {penMark}
                {isWrong ? <PenCircle /> : null}
                {isWrong && !deleted ? (
                  <span className="animate-pop absolute -top-7 left-1/2 -translate-x-1/2 rounded px-1 text-xl font-black whitespace-nowrap text-rose-600 no-underline">{show(x.fix)}</span>
                ) : null}
              </button>
            );
          })}
        </p>
        <p className={`relative mt-2 text-sm font-semibold text-stone-500 transition-opacity duration-500 ${phase === "writing" ? "opacity-0" : "opacity-100"}`}>
          Kappa wanted to say: <span className="text-stone-700">{x.en}</span>
        </p>
      </div>

      {phase === "writing" ? (
        <p className="text-center text-sm font-bold text-stone-400">Tap the page to skip</p>
      ) : phase === "check" && !found ? (
        <p className="animate-rise text-center font-black text-stone-700">
          <span className="text-rose-600">Red pen ready!</span> Tap the part that is wrong.
        </p>
      ) : null}

      {found ? (
        <div className="animate-rise space-y-3">
          <p className="font-black text-stone-700">
            {deleted ? (
              <>
                Why no <span className="jp text-rose-600">{show(wrongText)}</span>? Fill in the reason.
              </>
            ) : (
              <>
                Why <span className="jp text-rose-600">{show(x.fix)}</span>? Fill in the reason.
              </>
            )}
          </p>
          {/* the reason, with its blanks in place */}
          <p className="rounded-2xl bg-amber-50/70 px-4 py-3.5 text-[17px] leading-[2.1] font-semibold text-stone-700 ring-1 ring-amber-900/10">
            {(() => {
              let k = -1;
              return x.reason.map((p, i) => {
                if ("text" in p) return <span key={i}>{p.text}</span>;
                k += 1;
                return slot(k);
              });
            })()}
          </p>
          {!checked ? (
            <div className="space-y-2.5">
              {blanks.map((b, k) => {
                const tone = BLANK[k % BLANK.length];
                return (
                  <div key={k} className="flex items-start gap-2.5">
                    <span className={`mt-2.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-black text-white ${tone.badge}`}>{k + 1}</span>
                    <div role="group" aria-label={`Blank ${k + 1}`} className="flex flex-1 flex-wrap gap-2">
                      {b.options.map((o, j) => {
                        const on = chosen[k] === j;
                        return (
                          <button
                            key={o}
                            type="button"
                            aria-pressed={on}
                            aria-label={`Blank ${k + 1}: ${o}`}
                            onClick={() => choose(k, j)}
                            className={`rounded-xl px-3.5 py-2.5 text-left text-[15px] leading-snug font-bold transition ${
                              on ? `${tone.fill} ${tone.ink} ring-2 ${tone.ring}` : "bg-white text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06] hover:-translate-y-0.5"
                            }`}
                          >
                            {o}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-emerald-50/70 px-4 py-3 ring-1 ring-emerald-200">
              <p className="jp text-xl font-bold text-emerald-800">{show(x.right)}</p>
              <p className="text-sm font-semibold text-emerald-900/80">{x.why}</p>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
