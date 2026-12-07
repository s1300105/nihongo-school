"use client";

import { useState } from "react";
import { buttonClass, secondaryButtonClass } from "@/components/ui";
import { GRADE_LABELS, type Grade } from "@/lib/fsrs";

type ReviewCard = { id: string; kind: string; front: string; back: string; reps: number; audio?: string };

export function ReviewSession({ cards, introLevel }: { cards: ReviewCard[]; introLevel: boolean }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const card = cards[index];
  if (!card) return <p className="text-green-700">All done for today! お疲れさまでした。</p>;

  // Intro level: the first two times, show Japanese and ask for the meaning.
  const reverse = introLevel && card.kind === "expression" && card.reps < 2;
  const question = reverse ? card.back : card.front;
  const answer = reverse ? card.front : card.back;

  async function rate(grade: Grade) {
    setBusy(true);
    await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId: card.id, grade }),
    });
    setBusy(false);
    setFlipped(false);
    setIndex((i) => i + 1);
  }

  return (
    <div className="space-y-4">
      <div className="text-xs text-stone-500">
        {index + 1} / {cards.length} · {card.kind === "mistake" ? "Your mistake" : card.kind === "listening" ? "Listening" : "Expression"}
      </div>
      <div className="jp min-h-28 whitespace-pre-line rounded-xl bg-stone-50 p-6 text-xl">
        {card.kind === "listening" && card.audio && !flipped ? <audio controls src={card.audio} /> : question}
      </div>
      {flipped ? (
        <>
          <div className="jp whitespace-pre-line rounded-xl border border-green-200 bg-green-50 p-6 text-lg">{answer}</div>
          {card.audio ? <audio controls src={card.audio} className="h-8" /> : null}
          <div className="flex flex-wrap gap-2">
            {([1, 2, 3, 4] as Grade[]).map((g) => (
              <button key={g} disabled={busy} onClick={() => rate(g)} className={g === 3 ? buttonClass : secondaryButtonClass}>
                {GRADE_LABELS[g]}
              </button>
            ))}
          </div>
        </>
      ) : (
        <button className={buttonClass} onClick={() => setFlipped(true)}>
          Say it, then show the answer
        </button>
      )}
    </div>
  );
}
