"use client";

import { ArrowLeft, ArrowRight, Check, GraduationCap, Lightbulb, RotateCcw, Star, Volume2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { buttonClass, inputClass, secondaryButtonClass } from "@/components/ui";
import { normalizeJa, sameAnswer } from "@/lib/diff";
import { type Drill, type PackExpression, type QuizItem, resultsByExpression, type SetExpression, shuffle } from "@/lib/review-pack";
import { Diff, sensei, TYPE_LABEL } from "./correction";

export type Phrase = SetExpression & { audio?: string; exampleAudio?: string; cardId?: string; pick?: string | null; picked?: boolean; extra?: PackExpression };
export type Mistake = { cardId: string; said: string; correct: string; type: string; note: string; by: string | null; at: string };
export type TeacherCard = { cardId: string; front: string; back: string; note: string | null };
type Grammar = { pattern: string; explanation_en: string; examples: { ja: string; en: string }[] } | null;

type Step = "phrases" | "grammar" | "mistakes" | "quiz" | "done";
const STEP_LABEL: Record<Step, string> = { phrases: "Phrases", grammar: "Grammar", mistakes: "Your mistakes", quiz: "Quiz", done: "Done" };

/** Reads Japanese aloud with the browser's voice, for sentences without a recording. */
function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

function SpeakButton({ text, src, label = "Listen", big = false }: { text: string; src?: string; label?: string; big?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => (src && audio.current ? audio.current.play() : speak(text))}
        className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-stone-700 transition hover:bg-stone-200 ${big ? "bg-stone-100 px-4 py-2 text-sm font-medium" : "size-8 bg-stone-100"}`}
        aria-label={`${label}: ${text}`}
      >
        <Volume2 className="size-4" aria-hidden /> {big ? label : null}
      </button>
      {src ? <audio ref={audio} src={src} preload="none" /> : null}
    </>
  );
}

function Highlight({ text, part }: { text: string; part: string }) {
  const key = part.replace(/^〜/, "");
  const at = key ? text.indexOf(key) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded bg-amber-100 px-0.5 text-inherit">{key}</mark>
      {text.slice(at + key.length)}
    </>
  );
}

export function LessonReview(props: { phrases: Phrase[]; grammar: Grammar; drills: Drill[]; quiz: QuizItem[]; mistakes: Mistake[]; teacherCards: TeacherCard[] }) {
  const steps: Step[] = ["phrases", ...(props.grammar ? (["grammar"] as const) : []), ...(props.mistakes.length ? (["mistakes"] as const) : []), "quiz", "done"];
  const [step, setStep] = useState<Step>("phrases");
  const [quizRight, setQuizRight] = useState<boolean[]>([]);
  const [fixed, setFixed] = useState<Record<string, boolean>>({});
  const [run, setRun] = useState(0); // a new run of the same lesson starts fresh
  const at = steps.indexOf(step);
  const next = () => setStep(steps[Math.min(at + 1, steps.length - 1)]);

  return (
    <div className="space-y-6">
      <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => (s !== "done" || step === "done" ? setStep(s) : null)}
              className="group flex w-full flex-col gap-1.5 text-left"
              aria-current={s === step ? "step" : undefined}
            >
              <span className={`h-1.5 w-full rounded-full transition ${i < at ? "bg-brand/60" : i === at ? "bg-brand" : "bg-stone-200 group-hover:bg-stone-300"}`} />
              <span className={`hidden text-xs sm:block ${s === step ? "font-semibold text-stone-900" : "text-stone-500"}`}>{STEP_LABEL[s]}</span>
            </button>
          </li>
        ))}
      </ol>

      {step === "phrases" ? (
        <Phrases key={run} phrases={props.phrases} teacherCards={props.teacherCards} onDone={next} />
      ) : step === "grammar" && props.grammar ? (
        <GrammarStep grammar={props.grammar} drills={props.drills} onDone={next} />
      ) : step === "mistakes" ? (
        <Mistakes key={run} mistakes={props.mistakes} onResult={(id, ok) => setFixed((f) => ({ ...f, [id]: ok }))} onDone={next} />
      ) : step === "quiz" ? (
        <Quiz
          key={run}
          items={props.quiz}
          onDone={(right) => {
            setQuizRight(right);
            next();
          }}
        />
      ) : (
        <Done
          phrases={props.phrases}
          quiz={props.quiz}
          right={quizRight}
          fixed={fixed}
          onAgain={() => {
            setRun((r) => r + 1);
            setQuizRight([]);
            setFixed({});
            setStep("phrases");
          }}
        />
      )}
    </div>
  );
}

/** One phrase at a time: the phrase, how it is used, more examples, related words. */
function Phrases({ phrases, teacherCards, onDone }: { phrases: Phrase[]; teacherCards: TeacherCard[]; onDone: () => void }) {
  const total = phrases.length + teacherCards.length;
  const [i, setI] = useState(0);
  const p = phrases[i];
  const t = i >= phrases.length ? teacherCards[i - phrases.length] : null;
  const [shown, setShown] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-center gap-1.5" aria-label={`Phrase ${i + 1} of ${total}`}>
        {Array.from({ length: total }, (_, k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setI(k);
              setShown(false);
            }}
            className={`h-2 rounded-full transition-all ${k === i ? "w-6 bg-brand" : k < i ? "w-2 bg-brand/50" : "w-2 bg-stone-200"}`}
            aria-label={`Go to ${k + 1}`}
          />
        ))}
      </div>

      {p ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="rounded-2xl bg-gradient-to-br from-brand-soft to-white p-6 ring-1 ring-brand-muted/70">
            {p.picked ? (
              <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-white">
                <Star className="size-3.5" fill="currentColor" aria-hidden /> Teacher&apos;s pick
              </p>
            ) : null}
            <p className="jp text-4xl font-bold">{p.expression}</p>
            <p className="jp mt-1 text-stone-500">{p.reading}</p>
            <p className="mt-3 text-xl font-medium">{p.meaning_en}</p>
            <div className="mt-4">
              <SpeakButton text={p.expression.replace(/^〜/, "")} src={p.audio} big />
            </div>
            {p.pick ? (
              <p className="mt-4 flex items-start gap-2 rounded-xl bg-white/80 p-3 text-sm text-brand-strong ring-1 ring-brand-muted">
                <GraduationCap className="mt-0.5 size-4 shrink-0" aria-hidden /> {p.pick}
              </p>
            ) : null}
            {p.extra?.nuance_en ? (
              <p className="mt-4 flex items-start gap-2 text-sm text-stone-700">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden /> {p.extra.nuance_en}
              </p>
            ) : null}
            {p.extra?.variant_ja ? (
              <p className="mt-3 flex items-center gap-2 text-sm">
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-stone-500 ring-1 ring-stone-200">Other style</span>
                <span className="jp">{p.extra.variant_ja}</span>
              </p>
            ) : null}
          </div>

          <div className="space-y-4">
            <ul className="space-y-2">
              {[{ ja: p.example_ja, en: p.example_en }, ...(p.extra?.examples ?? [])].map((x, k) => (
                <li key={k} className="flex items-start gap-3 rounded-xl border border-stone-200 bg-white p-3">
                  <SpeakButton text={x.ja} src={k === 0 ? p.exampleAudio : undefined} />
                  <div className="min-w-0">
                    <p className="jp text-lg leading-snug">
                      <Highlight text={x.ja} part={p.expression} />
                    </p>
                    <p className="text-sm text-stone-500">{x.en}</p>
                  </div>
                </li>
              ))}
            </ul>
            {p.extra?.related.length ? (
              <ul className="flex flex-wrap gap-2" aria-label="Related">
                {p.extra.related.map((r) => (
                  <li key={r.ja} className="inline-flex items-center gap-2 rounded-full bg-stone-100 py-1 pr-3 pl-1">
                    <SpeakButton text={r.ja} />
                    <span className="jp font-medium">{r.ja}</span>
                    <span className="text-sm text-stone-500">{r.en}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : t ? (
        <div className="mx-auto max-w-xl space-y-4 text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-sm font-semibold text-white">
            <GraduationCap className="size-4" aria-hidden /> From your teacher
          </p>
          <p className="text-2xl font-medium">{t.front}</p>
          {t.note ? <p className="text-brand-strong">{t.note}</p> : null}
          {shown ? (
            <p className="jp flex items-center justify-center gap-3 text-3xl text-emerald-900">
              {t.back} <SpeakButton text={t.back} />
            </p>
          ) : (
            <button type="button" className={secondaryButtonClass} onClick={() => setShown(true)}>
              Show
            </button>
          )}
        </div>
      ) : null}

      <div className="flex items-center justify-between">
        <button
          type="button"
          className={secondaryButtonClass}
          disabled={i === 0}
          onClick={() => {
            setI(i - 1);
            setShown(false);
          }}
        >
          <ArrowLeft className="size-4" aria-hidden />
        </button>
        <span className="text-sm font-semibold tabular-nums text-stone-500">
          {i + 1}/{total}
        </span>
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            if (i + 1 < total) {
              setI(i + 1);
              setShown(false);
            } else onDone();
          }}
        >
          {i + 1 < total ? "Next" : "Done"} <ArrowRight className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

function Choices({ choices, answer, picked, onPick, ja = true }: { choices: string[]; answer: number; picked: number | null; onPick: (k: number) => void; ja?: boolean }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {choices.map((c, k) => {
        const state = picked === null ? "idle" : k === answer ? "right" : k === picked ? "wrong" : "idle";
        return (
          <button
            key={k}
            type="button"
            disabled={picked !== null}
            onClick={() => onPick(k)}
            className={`${ja ? "jp" : ""} flex items-center justify-between gap-2 rounded-xl border-2 px-4 py-3 text-left text-lg transition ${
              state === "right"
                ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                : state === "wrong"
                  ? "border-rose-400 bg-rose-50 text-rose-800"
                  : "border-stone-200 bg-white hover:border-stone-300 disabled:opacity-60"
            }`}
          >
            {c}
            {state === "right" ? <Check className="size-5 shrink-0" strokeWidth={3} aria-label="right" /> : state === "wrong" ? <X className="size-5 shrink-0" aria-label="wrong" /> : null}
          </button>
        );
      })}
    </div>
  );
}

function GrammarStep({ grammar, drills, onDone }: { grammar: NonNullable<Grammar>; drills: Drill[]; onDone: () => void }) {
  const [picked, setPicked] = useState<(number | null)[]>(drills.map(() => null));
  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-sky-50 to-white p-6 ring-1 ring-sky-100">
        <p className="jp text-3xl font-bold">{grammar.pattern}</p>
        <p className="mt-2 whitespace-pre-line text-stone-700">{grammar.explanation_en}</p>
        <ul className="mt-4 space-y-2">
          {grammar.examples.map((x) => (
            <li key={x.ja} className="flex items-start gap-3">
              <SpeakButton text={x.ja} />
              <div>
                <p className="jp text-lg">{x.ja}</p>
                <p className="text-sm text-stone-500">{x.en}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      {drills.length ? (
        <ol className="space-y-5">
          {drills.map((d, i) => (
            <li key={i} className="space-y-2">
              <p className="jp text-xl">{d.ja_with_blank}</p>
              <Choices choices={d.choices} answer={d.answer} picked={picked[i]} onPick={(k) => setPicked(picked.map((p, j) => (j === i ? k : p)))} />
              {picked[i] !== null ? <p className="text-sm text-stone-500">{d.en}</p> : null}
            </li>
          ))}
        </ol>
      ) : null}
      <div className="flex justify-end">
        <button type="button" className={buttonClass} onClick={onDone}>
          Next <ArrowRight className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** The teacher's corrections: try to fix each one, then see the teacher's version and note. */
function Mistakes({ mistakes, onResult, onDone }: { mistakes: Mistake[]; onResult: (cardId: string, ok: boolean) => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState(false);
  const m = mistakes[i];
  const right = shown && typed ? sameAnswer(typed, m.correct) : null;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between text-sm">
        <span className="rounded-full bg-stone-100 px-2.5 py-1 font-medium text-stone-600">{TYPE_LABEL[m.type] ?? m.type}</span>
        <span className="font-semibold tabular-nums text-stone-500">
          {i + 1}/{mistakes.length}
        </span>
      </div>
      <div className="flex flex-row-reverse items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-stone-200 text-xs font-bold text-stone-600" aria-hidden>
          You
        </span>
        <div className="text-right">
          <p className="mb-1 text-xs text-stone-500">In class, you said</p>
          <p className="jp inline-block rounded-2xl rounded-tr-sm bg-stone-100 px-4 py-3 text-left text-xl">
            {shown ? <Diff from={m.said} to={m.correct} side="from" /> : m.said}
          </p>
        </div>
      </div>
      {shown ? (
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-white" aria-hidden>
            <GraduationCap className="size-4" />
          </span>
          <div>
            <p className="mb-1 text-xs text-stone-500">{sensei(m.by)}</p>
            <div className="rounded-2xl rounded-tl-sm bg-brand-soft px-4 py-3 ring-1 ring-brand-muted">
              <p className="jp flex items-center gap-3 text-xl">
                <span>
                  <Diff from={m.said} to={m.correct} side="to" />
                </span>
                <SpeakButton text={m.correct} />
              </p>
              {m.note ? <p className="mt-2 text-sm text-brand-strong">{m.note}</p> : null}
            </div>
          </div>
        </div>
      ) : null}
      {shown && typed ? (
        <p className={`jp flex items-center justify-center gap-2 ${right ? "text-emerald-700" : "text-stone-600"}`}>
          {right ? <Check className="size-4" strokeWidth={3} aria-label="right" /> : <X className="size-4 text-rose-500" aria-label="not quite" />}
          {right ? typed : <Diff from={normalizeJa(typed)} to={normalizeJa(m.correct)} side="from" />}
        </p>
      ) : null}
      {shown ? (
        <div className="flex justify-end">
          <button
            type="button"
            className={buttonClass}
            onClick={() => {
              onResult(m.cardId, !!right);
              if (i + 1 < mistakes.length) {
                setI(i + 1);
                setTyped("");
                setShown(false);
              } else onDone();
            }}
          >
            Next <ArrowRight className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setShown(true);
          }}
        >
          <input value={typed} onChange={(e) => setTyped(e.target.value)} lang="ja" className={`${inputClass} jp`} placeholder="Say it right" aria-label="Your answer" />
          <button className={`${buttonClass} shrink-0`}>{typed ? "Check" : "Show"}</button>
        </form>
      )}
    </div>
  );
}

/** Mixed questions, one at a time, with the answer right away. */
function Quiz({ items, onDone }: { items: QuizItem[]; onDone: (right: boolean[]) => void }) {
  const [i, setI] = useState(0);
  const [right, setRight] = useState<boolean[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [built, setBuilt] = useState<number[]>([]);
  const q = items[i];
  const order = useMemo(() => (q?.kind === "order" ? shuffle(q.chunks.map((_, k) => k), i + q.chunks.length + 3) : []), [q, i]);
  useEffect(() => {
    if (q?.kind === "listen") speak(q.ja);
  }, [q]);
  if (!q) return null;
  const answered = q.kind === "order" ? built.length === q.chunks.length : picked !== null;
  const ok = q.kind === "order" ? built.every((k, n) => k === n) : picked === q.answer;
  const go = () => {
    const r = [...right, ok];
    setRight(r);
    setPicked(null);
    setBuilt([]);
    if (i + 1 < items.length) setI(i + 1);
    else onDone(r);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <ol className="flex gap-1" aria-label={`Question ${i + 1} of ${items.length}`}>
        {items.map((_, k) => (
          <li key={k} className={`h-1.5 flex-1 rounded-full ${k < i ? (right[k] ? "bg-emerald-500" : "bg-rose-400") : k === i ? "bg-brand" : "bg-stone-200"}`} />
        ))}
      </ol>

      {q.kind === "choose" ? (
        <>
          <p className="text-center text-2xl font-medium">{q.prompt_en}</p>
          <Choices choices={q.choices} answer={q.answer} picked={picked} onPick={setPicked} />
        </>
      ) : q.kind === "particle" ? (
        <>
          <p className="jp text-center text-3xl">{q.ja_with_blank}</p>
          <p className="text-center text-stone-500">{q.prompt_en}</p>
          <Choices choices={q.choices} answer={q.answer} picked={picked} onPick={setPicked} />
        </>
      ) : q.kind === "listen" ? (
        <>
          <div className="flex justify-center">
            <button type="button" onClick={() => speak(q.ja)} className="flex size-20 items-center justify-center rounded-full bg-brand text-white shadow-[0_6px_0_#9a3412]" aria-label="Play again">
              <Volume2 className="size-9" aria-hidden />
            </button>
          </div>
          {picked !== null ? <p className="jp text-center text-xl">{q.ja}</p> : null}
          <Choices choices={q.choices} answer={q.answer} picked={picked} onPick={setPicked} ja={false} />
        </>
      ) : (
        <>
          <p className="text-center text-2xl font-medium">{q.prompt_en}</p>
          <div className={`jp flex min-h-16 flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-3 text-xl ${answered ? (ok ? "border-emerald-400 bg-emerald-50" : "border-rose-300 bg-rose-50") : "border-stone-200"}`}>
            {built.map((k, n) => (
              <button key={n} type="button" disabled={answered} onClick={() => setBuilt(built.filter((_, j) => j !== n))} className="rounded-xl bg-white px-3 py-2 shadow-sm ring-1 ring-stone-200">
                {q.chunks[k]}
              </button>
            ))}
          </div>
          <div className="jp flex flex-wrap justify-center gap-2 text-xl">
            {order.map((k) => (
              <button
                key={k}
                type="button"
                disabled={built.includes(k) || answered}
                onClick={() => setBuilt([...built, k])}
                className="rounded-xl bg-white px-3 py-2 shadow-[0_3px_0_#d6d3d1] ring-1 ring-stone-200 transition disabled:opacity-25"
              >
                {q.chunks[k]}
              </button>
            ))}
          </div>
          {answered && !ok ? <p className="jp text-center text-lg text-emerald-800">{q.ja}</p> : null}
        </>
      )}

      {answered ? (
        <div className={`flex items-center justify-between gap-4 rounded-2xl px-4 py-3 ${ok ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"}`}>
          <p className="flex items-center gap-2 font-medium">
            {ok ? <Check className="size-5" strokeWidth={3} aria-hidden /> : <X className="size-5" aria-hidden />}
            <span>{q.explanation_en}</span>
          </p>
          <button type="button" className={buttonClass} onClick={go}>
            Continue
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Done({ phrases, quiz, right, fixed, onAgain }: { phrases: Phrase[]; quiz: QuizItem[]; right: boolean[]; fixed: Record<string, boolean>; onAgain: () => void }) {
  const score = right.filter(Boolean).length;
  const byExpr = resultsByExpression(quiz, right);
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const results = [
      ...phrases.filter((p) => p.cardId && byExpr.has(p.position)).map((p) => ({ cardId: p.cardId!, ok: byExpr.get(p.position)! })),
      ...Object.entries(fixed).map(([cardId, ok]) => ({ cardId, ok })),
    ];
    if (results.length)
      fetch("/api/review/lesson", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ results }) }).catch(() => {});
  }, [phrases, byExpr, fixed]);
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = quiz.length ? score / quiz.length : 0;

  return (
    <div className="flex flex-col items-center gap-6 py-2 text-center">
      <div className="relative size-40" role="img" aria-label={`${score} of ${quiz.length} right`}>
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
          <circle cx="60" cy="60" r={r} fill="none" stroke="#f5f5f4" strokeWidth="12" />
          <circle cx="60" cy="60" r={r} fill="none" stroke="#10b981" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-bold">
            {score}
            <span className="text-xl text-stone-400">/{quiz.length}</span>
          </span>
        </div>
      </div>
      <ul className="flex max-w-xl flex-wrap justify-center gap-2" aria-label="Phrases">
        {phrases.map((p) => {
          const ok = byExpr.get(p.position);
          return (
            <li
              key={p.position}
              className={`jp inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${ok === undefined ? "bg-stone-100 text-stone-600" : ok ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}
            >
              {ok === undefined ? null : ok ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : <RotateCcw className="size-3.5" aria-hidden />}
              {p.expression}
            </li>
          );
        })}
      </ul>
      <button type="button" className={secondaryButtonClass} onClick={onAgain}>
        <RotateCcw className="size-4" aria-hidden /> Again
      </button>
    </div>
  );
}
