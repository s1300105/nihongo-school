"use client";

import { useState, useTransition } from "react";
import { buttonClass, secondaryButtonClass } from "@/components/ui";
import { submitPlacement } from "./actions";

export function PlacementForm({ questions }: { questions: { q: string; options: string[] }[] }) {
  const [answers, setAnswers] = useState<(number | null)[]>(questions.map(() => null));
  const [pending, start] = useTransition();
  return (
    <div className="space-y-6">
      <button type="button" className={secondaryButtonClass} disabled={pending} onClick={() => start(() => submitPlacement(questions.map(() => null)))}>
        New to Japanese? Start from the beginning
      </button>
      {questions.map((q, i) => (
        <fieldset key={i} className="space-y-2">
          <legend className="jp font-medium">
            {i + 1}. {q.q}
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options.map((o, j) => (
              <label key={j} className={`jp cursor-pointer rounded-lg border px-3 py-2 text-sm ${answers[i] === j ? "border-brand bg-brand-soft" : "border-stone-200"}`}>
                <input
                  type="radio"
                  name={`q${i}`}
                  className="mr-2"
                  checked={answers[i] === j}
                  onChange={() => setAnswers((a) => a.map((x, k) => (k === i ? j : x)))}
                />
                {o}
              </label>
            ))}
          </div>
          {answers[i] !== null ? (
            <button type="button" className="py-1 text-sm font-medium text-stone-500 underline" onClick={() => setAnswers((a) => a.map((x, k) => (k === i ? null : x)))}>
              Clear answer {i + 1}
            </button>
          ) : null}
        </fieldset>
      ))}
      <p className="text-sm text-stone-600">
        {answers.filter((a) => a !== null).length} of {questions.length} answered
      </p>
      <button className={buttonClass} disabled={pending} onClick={() => start(() => submitPlacement(answers))}>
        {pending ? "Checking…" : "See my level"}
      </button>
    </div>
  );
}
