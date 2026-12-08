"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui";
import { submitRankTest } from "./actions";

export type Question = { id: string; section?: string; prompt: string; passage?: string; choices: string[] };

const SECTION: Record<string, string> = { vocabulary: "Vocabulary", grammar: "Grammar", reading: "Reading", listening: "Listening" };

export function TestForm({ attempt, questions }: { attempt: string; questions: Question[] }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [sending, setSending] = useState(false);
  const answered = Object.keys(answers).length;
  return (
    <form action={submitRankTest} onSubmit={() => setSending(true)} className="space-y-4">
      <input type="hidden" name="attempt" value={attempt} />
      <input type="hidden" name="answers" value={JSON.stringify(answers)} />
      <div className="sticky top-16 z-20 rounded-2xl border border-stone-200 bg-white/90 p-3 shadow-sm backdrop-blur lg:top-4">
        <div className="mb-1.5 flex justify-between text-sm">
          <span className="font-medium">
            {answered} of {questions.length} answered
          </span>
          <span className="text-stone-500">{Math.round((answered / questions.length) * 100)}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-stone-100">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(answered / questions.length) * 100}%` }} />
        </div>
      </div>
      <ol className="space-y-4">
        {questions.map((q, i) => (
          <li key={q.id} className="rounded-[var(--radius-card)] border border-stone-200/80 bg-white p-5 shadow-[var(--shadow-card)]">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
              {i + 1} · {SECTION[q.section ?? ""] ?? "Question"}
            </p>
            {q.passage ? <p className="jp mt-2 whitespace-pre-line rounded-xl bg-stone-50 p-3 text-sm">{q.passage}</p> : null}
            <p className="jp mt-2 font-medium">{q.prompt}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {q.choices.map((c, k) => {
                const on = answers[q.id] === k;
                return (
                  <label
                    key={k}
                    className={`jp flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${
                      on ? "border-brand bg-brand-soft ring-2 ring-brand/20" : "border-stone-200 hover:border-stone-300"
                    }`}
                  >
                    <input type="radio" name={`q-${q.id}`} className="accent-[var(--color-brand)]" checked={on} onChange={() => setAnswers({ ...answers, [q.id]: k })} />
                    {c}
                  </label>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-stone-500">{answered < questions.length ? `${questions.length - answered} unanswered questions count as wrong.` : "All answered."}</p>
        <button className={buttonClass} disabled={sending || answered === 0}>
          {sending ? "Marking…" : "Submit answers"}
        </button>
      </div>
    </form>
  );
}
