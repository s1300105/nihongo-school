"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui";

type Item = { prompt?: string; sentence_with_blank?: string; en?: string; explanation_en?: string };

export function DrillForm({ id, kind, items }: { id: string; kind: string; items: Item[] }) {
  const [answers, setAnswers] = useState<string[]>(items.map(() => ""));
  const [result, setResult] = useState<{ results: boolean[]; score: number; accepted: string[] } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/drills/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers }),
    });
    if (res.ok) setResult(await res.json());
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {items.map((item, i) => (
        <div key={i} className="space-y-1">
          <div className="jp">
            {i + 1}. {kind === "fix" ? item.prompt : item.sentence_with_blank}
          </div>
          {item.en ? <div className="text-xs text-stone-500">{item.en}</div> : null}
          <input
            lang="ja"
            className="jp w-full rounded-lg border border-stone-300 px-3 py-2"
            value={answers[i]}
            disabled={!!result}
            onChange={(e) => setAnswers((a) => a.map((x, k) => (k === i ? e.target.value : x)))}
          />
          {result ? (
            <div className={`jp text-sm ${result.results[i] ? "text-green-700" : "text-red-700"}`}>
              {result.results[i] ? "✓ Correct" : `✗ ${result.accepted[i]}`}
              {item.explanation_en && !result.results[i] ? <span className="text-stone-600"> — {item.explanation_en}</span> : null}
            </div>
          ) : null}
        </div>
      ))}
      {result ? (
        <p className="font-medium">
          Score: {result.score} / {items.length}
        </p>
      ) : (
        <button className={buttonClass}>Check</button>
      )}
    </form>
  );
}
