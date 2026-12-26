"use client";

import { Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { prefetchMascot } from "@/components/mascot";
import type { Exercise } from "@/lib/lesson/build";
import { CAUGHT, FINALE, FIXED, LAST, lineOf, posesOf, START, WAITING, type Pose, type Progress } from "@/lib/lesson/kappa-mood";
import { Hanamaru, KAPPA_SIZE, KappaSays, PenCircle } from "./homework";
import { useRuby } from "./script";
import { play } from "./sound";
import { HearIt, optionClass, TAG, WOOD, type Answer } from "./views";

type Mark = Extract<Exercise, { kind: "mark" }>;
/** The student marks the wrong pieces, then corrects the ones that are wrong indeed. */
type Phase = "mark" | "fix";

const key = (line: number, part: number) => `${line}:${part}`;
/** The text before and after a piece of a line, which its furigana goes by. */
const around = (parts: readonly { text: string }[], j: number) => ({
  before: parts.slice(0, j).map((p) => p.text).join(""),
  after: parts.slice(j + 1).map((p) => p.text).join(""),
});
/** The stops a text starts with. */
const stopsOf = (text: string) => text.match(/^[。、？！?!」]+/)?.[0] ?? "";
/** A piece and the 。 after it, never apart: a line does not start with a 。. */
function Together({ stops, children }: { stops: string; children: React.ReactNode }) {
  return stops ? <span className="whitespace-nowrap">{children}{stops}</span> : children;
}
const hash = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const PROUD = {
  translate: ["I translated the teacher's English. Perfect, right?", "Translation done! Word for word, I'm sure.", "Easy! The teacher's English, in perfect Japanese."],
  essay: ["I wrote this all by myself! Not one mistake.", "Read it, teacher! My best writing ever.", "Finished! I checked it twice, so it's perfect."],
};

/**
 * A page of Kappa's notebook to correct (docs/ゲームと学び方.md): his translation of the teacher's English, or an
 * essay. Nobody says how many mistakes there are. The student taps the pieces that are wrong (or none) and hands the
 * marks in; each mark on a real mistake then asks for its correction, a mark on a right piece is struck out. After
 * checking, the red pen puts right what was missed, and every mistake shows its reason.
 */
export function MarkView({ x, checked, onAnswer, progress = START }: { x: Mark; checked: boolean; onAnswer: (a: Answer) => void; progress?: Progress }) {
  const ruby = useRuby();
  const [phase, setPhase] = useState<Phase>("mark");
  const [marks, setMarks] = useState<Set<string>>(new Set());
  const [picks, setPicks] = useState<Map<string, number>>(new Map());
  const mistakes = useMemo(() => new Set(x.lines.flatMap((l, i) => (l.mistake ? [key(i, l.mistake.wrong)] : []))), [x.lines]);
  const found = [...marks].filter((k) => mistakes.has(k));
  const ready = phase === "fix" && found.every((k) => picks.has(k));
  const right =
    marks.size === mistakes.size &&
    found.length === mistakes.size &&
    found.every((k) => {
      const [i] = k.split(":").map(Number);
      const m = x.lines[i].mistake!;
      return m.options[picks.get(k)!] === m.fix;
    });
  const correct = x.page === "translate" ? x.lines[0].right : "";
  const hint = mistakes.size ? "Review the corrections below." : "Kappa got this one right.";
  useEffect(() => {
    onAnswer({ ready, right, correct, hint });
  }, [ready, right, correct, hint, onAnswer]);

  const toggle = (k: string) => {
    if (checked || phase !== "mark") return;
    setMarks((m) => {
      const n = new Set(m);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
    play("tap");
  };
  const handIn = () => {
    if (phase !== "mark") return;
    setPhase("fix");
    play(marks.size && ![...marks].some((k) => mistakes.has(k)) ? "wrong" : "tap");
  };
  const pick = (k: string, n: number) => {
    if (checked) return;
    setPicks((p) => new Map(p).set(k, n));
    play("tap");
  };

  const line = hash(x.say);
  const none = mistakes.size === 0;
  // marks on pieces that were right: said so after checking, so the student stops looking for a mistake there
  // (docs/依頼/app/2026-12-26_reviewからapp_復習で正しい文に付けた印の説明.md)
  const extra = [...marks].filter((k) => !mistakes.has(k)).map((k) => {
    const [i, j] = k.split(":").map(Number);
    return { k, text: x.lines[i].parts[j].text, before: x.lines[i].parts.slice(0, j).map((p) => p.text).join(""), after: x.lines[i].parts.slice(j + 1).map((p) => p.text).join("") };
  });
  const { mood, last } = progress;
  const poses = posesOf(progress);
  // The answer that is likely next: only that one reaction is fetched ahead.
  const next = last ? poses.finale.action : poses.fixed.action;
  useEffect(() => prefetchMascot("kappa", [next], KAPPA_SIZE), [next]);
  const kappa: Pose & { say: string; sub?: string } = checked
    ? right && last
      ? { ...poses.finale, say: LAST.right }
      : right
        ? none
          ? { action: "mie", once: true, then: "proud", say: "See? Perfect this time!" }
          : { ...poses.fixed, say: mistakes.size > 1 && mood === "sure" ? "Eh?! You found them all… Thank you, teacher!" : lineOf(FIXED[mood], line) }
        : last
          ? { ...FINALE.wrong, say: LAST.wrong, sub: "Read the red pen once more." }
          : { action: "think", say: "Hmm… so that's how it goes.", sub: "Read the red pen once more." }
    : phase === "fix"
      ? found.length
        ? { ...poses.caught, say: CAUGHT[mood], sub: "Then how do I fix it?" }
        : { action: "mie", once: true, then: "proud", say: "Hehe. All done, teacher?" }
      : { ...poses.wait, say: lineOf(mood === "sure" ? PROUD[x.page] : WAITING[mood], line), sub: "Tap every mistake. Maybe there are none!" };

  return (
    <div className="space-y-5 flat:space-y-3">
      <KappaSays kappa={kappa} checked={checked} />

      {x.source ? (
        <div className="rounded-2xl bg-white/80 px-5 py-3 shadow-sm ring-1 ring-stone-900/[0.06]">
          <p className="text-xs font-extrabold tracking-[0.14em] text-stone-400 uppercase">The teacher&apos;s English</p>
          <p className="text-lg font-bold text-stone-800">{x.source}</p>
        </div>
      ) : null}

      {/* Kappa's notebook page */}
      <div className="animate-rise relative rotate-[-0.6deg] rounded-[1.4rem] bg-[#fffdf5] px-6 pt-5 pb-5 pl-10 shadow-[0_2px_4px_rgba(28,25,23,0.06),0_18px_40px_-18px_rgba(28,25,23,0.35)] ring-1 ring-amber-900/10">
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[1.4rem] bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_calc(2.75rem-1px),#dbe7f3_calc(2.75rem-1px),#dbe7f3_2.75rem)] bg-[position:0_0.9rem]" />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-6 w-px bg-rose-300/80" />
        {checked && right ? <Hanamaru /> : null}
        <p className="relative mb-1 text-xs font-extrabold tracking-[0.14em] text-amber-700/80 uppercase">{x.page === "essay" ? `Kappa's essay · ${x.title}` : x.title}</p>
        <div className="relative pt-3">
          {x.lines.map((l, i) => (
            <p key={i} className="jp text-[22px] leading-[2.75rem] [line-break:strict] sm:text-2xl">
              {l.parts.map((p, j) => {
                const k = key(i, j);
                if (!p.tile) {
                  // (its 。 or 、 went with the piece before it)
                  const rest = j ? p.text.slice(stopsOf(p.text).length) : p.text;
                  return rest ? <span key={j}>{ruby(rest, { ...around(l.parts, j), before: around(l.parts, j).before + p.text.slice(0, p.text.length - rest.length) })}</span> : null;
                }
                const next = l.parts[j + 1];
                const stops = next && !next.tile ? stopsOf(next.text) : "";
                const marked = marks.has(k);
                const real = mistakes.has(k);
                // Once the marks are in, a mark on a right piece turns grey; after checking, every mistake is struck
                // out with its correction in red after it (also the ones the student missed).
                const wrongMark = phase === "fix" && marked && !real;
                const corrected = checked && real;
                const fix = corrected ? l.mistake!.fix : "";
                return (
                  <span key={j}>
                    <Together stops={fix ? "" : stops}>
                    <button
                      type="button"
                      disabled={checked || phase !== "mark"}
                      onClick={() => toggle(k)}
                      aria-pressed={marked}
                      className={`relative mx-[1.5px] rounded-sm whitespace-normal transition ${
                        phase === "mark" && !checked ? "underline decoration-stone-300 decoration-dotted decoration-2 underline-offset-[7px] hover:bg-amber-100/70" : ""
                      } ${corrected ? "text-rose-600/70 line-through decoration-rose-500 decoration-2" : ""}`}
                    >
                      {ruby(p.text, around(l.parts, j))}
                      {marked || corrected ? <PenCircle color={wrongMark ? "#a8a29e" : "#e11d48"} /> : null}
                    </button>
                    </Together>
                    {fix ? (
                      <Together stops={stops}>
                        <span className="animate-pop ml-1 font-black text-rose-600">{ruby(fix, around(l.parts, j))}</span>
                      </Together>
                    ) : null}
                  </span>
                );
              })}
            </p>
          ))}
        </div>
      </div>

      {phase === "fix" && [...marks].some((k) => !mistakes.has(k)) ? (
        <p className="animate-rise -mt-1 flex items-center gap-2 text-sm font-bold text-stone-500">
          <span className="inline-block size-3.5 rounded-full border-2 border-stone-400" aria-hidden /> Grey circles: Kappa had those parts right.
        </p>
      ) : null}

      {/* Hand the marks in */}
      {phase === "mark" && !checked ? (
        <button
          type="button"
          onClick={handIn}
          className={`animate-rise flex w-full items-center justify-center gap-2 ${TAG} px-4 py-3.5 text-base font-black transition sm:text-[17px] ${
            marks.size ? "bg-rose-600 text-white shadow-[0_8px_20px_-10px_rgba(225,29,72,0.7)] hover:bg-rose-500" : WOOD.idle
          }`}
        >
          {marks.size ? (
            <>Hand back with {marks.size} mark{marks.size > 1 ? "s" : ""}</>
          ) : (
            <>
              <Check className="size-5 text-emerald-500" strokeWidth={3} /> No mistakes
            </>
          )}
        </button>
      ) : null}

      {/* Correct each real mistake that was marked */}
      {phase === "fix" && found.length ? (
        <div className="animate-rise space-y-4">
          {found.map((k) => {
            const [i, j] = k.split(":").map(Number);
            const l = x.lines[i];
            const m = l.mistake!;
            const before = l.parts.slice(0, j).map((p) => p.text).join("");
            const after = l.parts.slice(j + 1).map((p) => p.text).join("");
            return (
              <div key={k} className="space-y-2">
                <p className="font-black text-stone-700">
                  How do you fix <span className="jp rounded-md bg-rose-100 px-1.5 text-rose-700">{ruby(l.parts[j].text, { before, after })}</span>?
                </p>
                <ul className="grid gap-2.5">
                  {m.options.map((o, n) => {
                    const state = checked ? (o === m.fix ? "right" : picks.get(k) === n ? "wrong" : "idle") : picks.get(k) === n ? "picked" : "idle";
                    return (
                      <li key={n}>
                        <button type="button" disabled={checked} onClick={() => pick(k, n)} aria-pressed={picks.get(k) === n} className={optionClass(state)}>
                          <span className="jp text-xl leading-snug">
                            {ruby(before, { after: o + after })}
                            {o ? <span className="mx-px rounded-md bg-amber-200/70 px-1 font-black text-amber-950">{ruby(o, { before, after })}</span> : <span className="mx-px rounded-md bg-amber-200/70 px-1 text-sm font-black text-amber-950">(remove it)</span>}
                            {ruby(after, { before: before + o })}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      ) : null}

      {checked && x.page === "translate" ? <HearIt text={x.say} /> : null}

      {/* After checking: the right text and every mistake's reason */}
      {checked ? (
        <div className="animate-rise space-y-2 rounded-2xl bg-emerald-50/70 px-4 py-3 ring-1 ring-emerald-200">
          {none ? <p className="text-sm font-extrabold text-emerald-700">Kappa got this one right.</p> : null}
          {extra.length ? (
            <p className="text-sm font-bold text-stone-700">
              {extra.map((e, n) => (
                <span key={e.k}>
                  {n ? "、" : ""}
                  <span className="jp rounded-md bg-stone-200/80 px-1 font-black text-stone-800">{ruby(e.text, { before: e.before, after: e.after })}</span>
                </span>
              ))}{" "}
              {extra.length > 1 ? "were" : "was"} right as it was: {none ? "there was nothing to correct." : "no need to mark it."}
            </p>
          ) : null}
          {x.lines.map((l, i) => (
            <div key={i}>
              {/* (what the red pen shows on the page, in words) */}
              {l.mistake ? (
                <p className="sr-only">
                  Mistake: <span lang="ja">{l.parts[l.mistake.wrong].text}</span>. {l.mistake.fix ? <>Correction: <span lang="ja">{l.mistake.fix}</span>.</> : "Remove it."}
                </p>
              ) : null}
              <p className={`jp text-lg font-bold ${l.mistake ? "text-emerald-800" : "text-emerald-900/70"}`}>{ruby(l.right)}</p>
              {x.page === "essay" ? <p className="text-sm font-semibold text-stone-700">{l.en}</p> : null}
              {l.mistake ? <p className="text-sm font-semibold text-emerald-900/80">{l.mistake.why}</p> : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
