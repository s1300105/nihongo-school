"use client";

import { Pencil } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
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

const hash = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
 * one "because" card and one "so" card out of four, which make one reason together. Right only when the first tap
 * found the mistake and both cards are right.
 */
export function FixView({ x, checked, onAnswer }: { x: Fix; checked: boolean; onAnswer: (a: Answer) => void }) {
  const show = useShow();
  const [phase, setPhase] = useState<Phase>("writing");
  const [found, setFound] = useState(false);
  const [slips, setSlips] = useState<number[]>([]); // pieces tapped that were right all along
  const [shake, setShake] = useState<number | null>(null);
  const [because, setBecause] = useState<number | null>(null);
  const [so, setSo] = useState<number | null>(null);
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

  const [rb, rs] = x.answer;
  useEffect(() => {
    onAnswer({ ready: phase === "check" && found && because !== null && so !== null, right: slips.length === 0 && because === rb && so === rs, correct: x.right });
  }, [phase, found, slips.length, because, so, rb, rs, x.right, onAnswer]);
  useEffect(() => {
    if (checked) speak(x.say);
  }, [checked, x.say]);

  const pick = (i: number) => {
    if (checked) return;
    const c = x.cards[i];
    if (c.half === "because") setBecause((b) => (b === i ? null : i));
    else setSo((v) => (v === i ? null : i));
    play("tap");
  };
  // Keys 1–4 pick a card once the mistake is found.
  useEffect(() => {
    if (checked || !found) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= x.cards.length) pick(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [checked, found, x.cards]);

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
  const right = checked && slips.length === 0 && because === rb && so === rs;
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

  /** A slot of the reason: the card put there, or a dashed space. */
  const slot = (i: number | null, half: "because" | "so", rightIdx: number) => {
    const c = i === null ? null : x.cards[i];
    const tone = !checked ? (c ? "border-transparent bg-sky-50 text-sky-900 ring-2 ring-sky-300" : "border-dashed border-stone-300 bg-white/60 text-stone-400") : i === rightIdx ? "border-transparent bg-emerald-50 text-emerald-900 ring-2 ring-emerald-400" : "animate-shake border-transparent bg-rose-50 text-rose-800 ring-2 ring-rose-300";
    return (
      <button
        type="button"
        disabled={checked || i === null}
        onClick={() => (half === "because" ? setBecause(null) : setSo(null))}
        aria-label={c ? `Take back: ${c.text}` : half === "because" ? "The first half of the reason" : "The second half of the reason"}
        className={`min-h-11 rounded-xl border-2 px-3 py-2 text-left text-[15px] leading-snug font-bold transition ${tone}`}
      >
        {c ? c.text : half === "because" ? "what is going on…" : "so…"}
      </button>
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
                Why no <span className="jp text-rose-600">{show(wrongText)}</span>? Make the reason from two cards.
              </>
            ) : (
              <>
                Why <span className="jp text-rose-600">{show(x.fix)}</span>? Make the reason from two cards.
              </>
            )}
          </p>
          {/* the reason, as it is being made: "<because>, <so>." */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 rounded-2xl bg-amber-50/70 px-3 py-3 ring-1 ring-amber-900/10">
            {slot(because, "because", rb)}
            <span className="text-lg font-black text-stone-400">,</span>
            {slot(so, "so", rs)}
            <span className="text-lg font-black text-stone-400">.</span>
          </div>
          {!checked ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {x.cards.map((c, i) => {
                const used = i === because || i === so;
                return (
                  <button
                    key={c.text}
                    type="button"
                    onClick={() => pick(i)}
                    aria-pressed={used}
                    className={`rounded-2xl px-4 py-3 text-left text-[15px] leading-snug font-semibold transition ${i % 2 ? "rotate-[0.5deg]" : "-rotate-[0.5deg]"} ${
                      used ? "bg-stone-100 text-stone-400 ring-1 ring-stone-200" : "bg-white text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06] hover:-translate-y-0.5"
                    }`}
                  >
                    {c.text}
                  </button>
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
