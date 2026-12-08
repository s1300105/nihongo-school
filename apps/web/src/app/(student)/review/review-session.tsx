"use client";

import { Check, MessageSquareQuote, Mic } from "lucide-react";
import { useState } from "react";
import { buttonClass } from "@/components/ui";
import { GRADE_LABELS, type Grade } from "@/lib/fsrs";
import { SourceChip } from "./source-chip";
import type { Source } from "./sources";

type ReviewCard = {
  id: string;
  kind: string;
  front: string;
  back: string;
  reps: number;
  audio?: string;
  source: Source;
  setTitle: string | null;
  lessonNo: number | null;
  note?: string | null;
};

const KIND: Record<string, string> = { expression: "Expression", mistake: "Your mistake", listening: "Listening", note: "From your teacher" };
const GRADE_CLASS: Record<Grade, string> = {
  1: "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
  2: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100",
  3: "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
  4: "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100",
};

export function ReviewSession({ cards, introLevel }: { cards: ReviewCard[]; introLevel: boolean }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const card = cards[index];

  const bar = (
    <div className="flex items-center gap-3">
      <ol className="flex flex-1 gap-1" aria-label={`Card ${Math.min(index + 1, cards.length)} of ${cards.length}`}>
        {cards.map((c, i) => (
          <li key={c.id} className={`h-1.5 flex-1 rounded-full ${i < index ? "bg-emerald-500" : i === index ? "bg-brand" : "bg-stone-200"}`} />
        ))}
      </ol>
      <span className="text-sm font-semibold tabular-nums text-stone-600">
        {Math.min(index + 1, cards.length)}/{cards.length}
      </span>
    </div>
  );

  if (!card)
    return (
      <div className="space-y-6">
        {bar}
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_6px_0_#047857]">
            <Check className="size-8" strokeWidth={3} aria-hidden />
          </span>
          <p className="text-lg font-semibold">All done for today</p>
          <p className="jp text-stone-500">お疲れさまでした。</p>
        </div>
      </div>
    );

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
    <div className="space-y-5">
      {bar}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 px-4 py-2.5">
          <SourceChip source={card.source} detail={[card.lessonNo ? `Lesson ${card.lessonNo}` : null, card.setTitle].filter(Boolean).join(" · ")} />
          <span className="shrink-0 text-xs text-stone-500">{KIND[card.kind] ?? card.kind}</span>
        </div>
        <div className="jp flex min-h-44 items-center justify-center whitespace-pre-line px-6 py-8 text-center text-2xl">
          {card.kind === "listening" && card.audio && !flipped ? <audio controls src={card.audio} /> : question}
        </div>
        {card.note ? (
          <p className="flex items-center justify-center gap-1.5 border-t border-brand-muted/60 bg-brand-soft/60 px-4 py-2 text-sm text-brand-strong">
            <MessageSquareQuote className="size-4 shrink-0" aria-hidden /> {card.note}
          </p>
        ) : null}
        {flipped ? (
          <div className="jp border-t border-emerald-100 bg-emerald-50/70 px-6 py-6 text-center text-xl whitespace-pre-line text-emerald-900">
            {answer}
            {card.audio ? <audio controls src={card.audio} className="mx-auto mt-3 h-8" /> : null}
          </div>
        ) : null}
      </div>
      {flipped ? (
        <div className="grid grid-cols-4 gap-2">
          {([1, 2, 3, 4] as Grade[]).map((g) => (
            <button key={g} disabled={busy} onClick={() => rate(g)} className={`rounded-xl border py-3 text-sm font-semibold transition disabled:opacity-50 ${GRADE_CLASS[g]}`}>
              {GRADE_LABELS[g]}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <button className={`${buttonClass} w-full sm:w-64`} onClick={() => setFlipped(true)}>
            Show answer
          </button>
          <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
            <Mic className="size-3.5" aria-hidden /> Say it out loud first
          </span>
        </div>
      )}
    </div>
  );
}
