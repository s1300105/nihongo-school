"use client";

import { Check, GraduationCap, Mic, Volume2, X } from "lucide-react";
import { useRef, useState } from "react";
import { buttonClass, inputClass } from "@/components/ui";
import { normalizeJa, sameAnswer } from "@/lib/diff";
import { Diff, sensei, TYPE_LABEL } from "./correction";
import type { Grade } from "@/lib/fsrs";
import { SourceChip } from "./source-chip";
import type { Source } from "./sources";

export type MistakeInfo = { said: string; correct: string; type: string; note: string; by: string | null; at: string; teacherAdded: boolean };
export type ExpressionInfo = { expression: string; reading: string; meaning: string; exampleJa: string; exampleEn: string };
export type ReviewCard = {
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
  mistake?: MistakeInfo | null;
  expr?: ExpressionInfo | null;
};

const GRADES: { g: Grade; label: string; cls: string }[] = [
  { g: 1, label: "Again", cls: "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100" },
  { g: 2, label: "Almost", cls: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100" },
  { g: 3, label: "Got it", cls: "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" },
];
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

export function ReviewSession({ cards, introLevel, showSet = true }: { cards: ReviewCard[]; introLevel: boolean; showSet?: boolean }) {
  const [index, setIndex] = useState(0);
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
          <p className="text-lg font-semibold">All done</p>
          <p className="jp text-stone-500">お疲れさまでした。</p>
        </div>
      </div>
    );

  async function rate(grade: Grade) {
    setBusy(true);
    await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId: card.id, grade }),
    });
    setBusy(false);
    setIndex((i) => i + 1);
  }

  return (
    <div className="space-y-5">
      {bar}
      <CardView key={card.id} card={card} introLevel={introLevel} showSet={showSet} busy={busy} onRate={rate} />
    </div>
  );
}

/** One card: ask, let the student answer (typed or out loud), then show the answer and grade. */
function CardView({
  card,
  introLevel,
  showSet,
  busy,
  onRate,
}: {
  card: ReviewCard;
  introLevel: boolean;
  showSet: boolean;
  busy: boolean;
  onRate: (g: Grade) => void;
}) {
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const m = card.mistake;
  const e = card.expr;
  // N5: the first two times an expression comes up, show the Japanese and ask for the meaning.
  const reverse = introLevel && card.kind === "expression" && card.reps < 2;
  const key = e ? e.expression.replace(/^〜/, "") : "";
  const answer = m ? m.correct : e && !reverse ? key : card.back;
  const right = shown && typed && !reverse ? sameAnswer(typed, answer) || (!!e && sameAnswer(typed, e.reading)) : null;

  const where = [
    m ? (m.teacherAdded ? `Noticed by your teacher · ${day(m.at)}` : day(m.at)) : null,
    showSet ? [card.lessonNo ? `Lesson ${card.lessonNo}` : null, card.setTitle].filter(Boolean).join(" · ") : null,
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-4 py-2.5">
          <SourceChip source={card.source} detail={where.join(" · ") || undefined} />
          {m ? <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-600">{TYPE_LABEL[m.type] ?? m.type}</span> : null}
        </div>

        <div className="space-y-5 px-5 py-6 sm:px-8">
          {m ? (
            // Your mistake: what you said, then the teacher's correction and note.
            <>
              <Bubble who="You said" teacher={false}>
                {shown ? <Diff from={m.said} to={m.correct} side="from" /> : m.said}
              </Bubble>
              {shown ? (
                <Bubble who={sensei(m.by)} teacher>
                  <span className="text-xl">
                    <Diff from={m.said} to={m.correct} side="to" />
                  </span>
                  {m.note ? <span className="mt-2 block font-sans text-sm text-brand-strong">{m.note}</span> : null}
                </Bubble>
              ) : null}
            </>
          ) : card.kind === "note" ? (
            // Written by the teacher.
            <>
              <Bubble who={sensei(null)} teacher>
                <span className="font-sans">{card.front}</span>
              </Bubble>
              {shown ? <p className="jp text-center text-2xl text-emerald-900">{card.back}</p> : null}
            </>
          ) : e ? (
            reverse ? (
              <>
                <Expression e={e} />
                {shown ? <p className="text-center text-xl text-emerald-900">{e.meaning}</p> : null}
                {shown ? <Example e={e} /> : null}
              </>
            ) : (
              // Expression: the meaning and its example with a gap; then the expression in the example.
              <>
                <p className="text-center text-2xl font-medium">{e.meaning}</p>
                {shown ? (
                  <Expression e={e} />
                ) : key && e.exampleJa.includes(key) ? (
                  <p className="jp text-center text-lg text-stone-500">{e.exampleJa.replace(key, "＿＿＿")}</p>
                ) : null}
                {shown ? <Example e={e} /> : null}
              </>
            )
          ) : (
            <>
              <div className="jp text-center text-2xl whitespace-pre-line">
                {card.kind === "listening" && card.audio && !shown ? <audio controls src={card.audio} className="mx-auto" /> : card.front}
              </div>
              {shown ? <p className="jp text-center text-xl whitespace-pre-line text-emerald-900">{card.back}</p> : null}
            </>
          )}

          {card.audio && shown ? (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => audio.current?.play()}
                className="inline-flex items-center gap-2 rounded-full bg-stone-100 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-200"
              >
                <Volume2 className="size-4" aria-hidden /> Listen
              </button>
              <audio ref={audio} src={card.audio} preload="none" />
            </div>
          ) : null}

          {shown && typed && right !== null ? (
            <p className={`jp flex items-center justify-center gap-2 ${right ? "text-emerald-700" : "text-stone-600"}`}>
              {right ? <Check className="size-4" strokeWidth={3} aria-label="right" /> : <X className="size-4 text-rose-500" aria-label="not quite" />}
              {right ? typed : <Diff from={normalizeJa(typed)} to={normalizeJa(answer)} side="from" />}
            </p>
          ) : null}
        </div>

        {card.note ? (
          <p className="flex items-center justify-center gap-1.5 border-t border-brand-muted/60 bg-brand-soft/60 px-4 py-2 text-sm text-brand-strong">
            <GraduationCap className="size-4 shrink-0" aria-hidden /> {card.note}
          </p>
        ) : null}
      </div>

      {shown ? (
        <div className="grid grid-cols-3 gap-2">
          {GRADES.map(({ g, label, cls }) => (
            <button
              key={g}
              disabled={busy}
              onClick={() => onRate(g)}
              className={`rounded-xl border py-3 text-sm font-semibold transition disabled:opacity-50 ${cls} ${right !== null && (right ? g === 3 : g === 1) ? "ring-2 ring-current ring-offset-2" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      ) : (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            setShown(true);
          }}
          className="mx-auto flex max-w-lg gap-2"
        >
          <input
            value={typed}
            onChange={(ev) => setTyped(ev.target.value)}
            lang={reverse ? "en" : "ja"}
            className={`${inputClass} ${reverse ? "" : "jp"}`}
            placeholder={reverse ? "Meaning" : m ? "Say it right" : "Type it, or say it"}
            aria-label="Your answer"
          />
          <button className={`${buttonClass} shrink-0`}>
            {typed ? <Check className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />} {typed ? "Check" : "Show"}
          </button>
        </form>
      )}
    </div>
  );
}

function Bubble({ who, teacher, children }: { who: string; teacher: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex items-start gap-3 ${teacher ? "" : "flex-row-reverse"}`}>
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${teacher ? "bg-brand text-white" : "bg-stone-200 text-stone-600"}`}
        aria-hidden
      >
        {teacher ? <GraduationCap className="size-4" /> : "You"}
      </span>
      <div className={`max-w-[85%] ${teacher ? "" : "text-right"}`}>
        <p className="mb-1 text-xs font-medium text-stone-500">{who}</p>
        <div
          className={`jp inline-block rounded-2xl px-4 py-3 text-left text-lg ${teacher ? "rounded-tl-sm bg-brand-soft text-stone-900 ring-1 ring-brand-muted" : "rounded-tr-sm bg-stone-100 text-stone-800"}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function Expression({ e }: { e: ExpressionInfo }) {
  return (
    <p className="text-center">
      <span className="jp block text-3xl font-semibold">{e.expression}</span>
      <span className="jp mt-1 block text-stone-500">{e.reading}</span>
    </p>
  );
}

function Example({ e }: { e: ExpressionInfo }) {
  const key = e.expression.replace(/^〜/, "");
  const at = key ? e.exampleJa.indexOf(key) : -1;
  return (
    <div className="rounded-xl bg-stone-50 px-4 py-3 text-center">
      <p className="jp text-lg">
        {at >= 0 ? (
          <>
            {e.exampleJa.slice(0, at)}
            <mark className="rounded bg-amber-100 px-0.5 text-inherit">{key}</mark>
            {e.exampleJa.slice(at + key.length)}
          </>
        ) : (
          e.exampleJa
        )}
      </p>
      <p className="mt-1 text-sm text-stone-500">{e.exampleEn}</p>
    </div>
  );
}
