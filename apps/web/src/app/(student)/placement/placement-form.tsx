"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { btn } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { placementSettled, QUESTIONS } from "@/lib/placement";
import { submitPlacement } from "./actions";

/** The level check, one question at a time: an answer goes straight on to the next, and it ends as soon as the level
 * is clear (lib/placement.ts, placementSettled). */
export function PlacementForm() {
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const ended = placementSettled(answers);
  const heading = useRef<HTMLHeadingElement>(null);
  // Each new question is read out, and the keyboard goes on from it.
  useEffect(() => {
    if (answers.length) heading.current?.focus();
  }, [answers.length]);

  const send = (all: (number | null)[]) => {
    setFailed(false);
    start(async () => {
      try {
        await submitPlacement(all);
      } catch (e) {
        // (the way to the result comes as a throw of its own: let it through)
        if (String((e as { digest?: string })?.digest).startsWith("NEXT_REDIRECT")) throw e;
        setFailed(true);
      }
    });
  };
  const answer = (a: number | null) => {
    const all = [...answers, a];
    setAnswers(all);
    if (placementSettled(all)) send(all);
  };

  if (ended) {
    return (
      <div className="flex flex-col items-center gap-5 py-10 text-center">
        <Mascot action={failed ? "shake" : "think"} size={160} />
        <h2 ref={heading} tabIndex={-1} className="text-2xl font-black outline-none">{failed ? "Could not save your answers" : "Finding your level…"}</h2>
        {failed ? (
          <button type="button" onClick={() => send(answers)} disabled={pending} className={btn.green}>
            Try again
          </button>
        ) : null}
      </div>
    );
  }

  const i = answers.length;
  const q = QUESTIONS[i];
  return (
    <div className="mx-auto w-full max-w-lg space-y-5 low:space-y-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setAnswers(answers.slice(0, -1))}
          disabled={!i}
          aria-label="Back to the last question"
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-100 disabled:opacity-0"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </button>
        <div aria-hidden className="h-3 flex-1 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full rounded-full bg-kappa transition-[width] duration-300" style={{ width: `${(i / QUESTIONS.length) * 100}%` }} />
        </div>
      </div>
      <div key={i} className="animate-rise space-y-5 low:space-y-4">
        <div className="flex items-end gap-3">
          <Mascot action="idle" size={84} className="narrow:hidden" />
          <h2 ref={heading} tabIndex={-1} className="jp relative min-w-0 flex-1 break-keep wrap-anywhere rounded-3xl rounded-bl-md bg-white px-5 py-4 text-xl leading-relaxed font-bold ring-1 ring-stone-900/[0.08] outline-none">
            <span className="sr-only">Question {i + 1}. </span>
            {q.q}
          </h2>
        </div>
        <div className="grid gap-2.5">
          {q.options.map((o, k) => (
            <button key={o} type="button" onClick={() => answer(k)} className={`${btn.white} jp w-full justify-start! text-left text-lg`}>
              {o}
            </button>
          ))}
          <button type="button" onClick={() => answer(null)} className={`${btn.ghost} w-full`}>
            I don&apos;t know
          </button>
        </div>
      </div>
    </div>
  );
}
