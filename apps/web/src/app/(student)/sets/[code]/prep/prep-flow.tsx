"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { buttonClass, Card, secondaryButtonClass } from "@/components/ui";
import { formsOf, type MarkKind, type MarkRule, markHtml, markText } from "@/lib/highlight";
import { savePrep } from "./actions";

type Expression = { position: number; expression: string; reading: string; meaning_en: string; example_ja: string; example_en: string };
type Props = {
  setId: string;
  title: string;
  materialType: string;
  intro: string;
  body: Record<string, any>;
  furigana: string | null;
  translation: string;
  expressions: Expression[];
  grammar: { pattern: string; explanation_en: string; examples: { ja: string; en: string }[] } | null;
  comprehension: { question_ja: string; answer_ja: string }[];
  audio: Record<string, string>;
  initialKnown: number[];
  alreadyDone: boolean;
};

// The phrases and the grammar come first, so the dialogue or article is read with them already in mind.
const STEPS = ["Scene", "Expressions", "Grammar", "Read & listen", "Check", "Done"];
const STEP = { scene: 0, expressions: 1, grammar: 2, read: 3, check: 4, done: 5 } as const;

/** How each kind of mark looks: expressions as a marker pen, the grammar point underlined. */
const MARK: Record<MarkKind, string> = {
  expr: "rounded-sm bg-amber-200/80 px-px text-inherit",
  grammar: "rounded-sm bg-sky-100 px-px text-inherit underline decoration-sky-500 decoration-2 underline-offset-4",
};

function Audio({ src }: { src?: string }) {
  return src ? <audio controls preload="none" src={src} className="h-8" /> : null;
}

function shuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let x = seed;
  for (let i = a.length - 1; i > 0; i--) {
    x = (x * 9301 + 49297) % 233280;
    const j = Math.floor((x / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function PrepFlow(p: Props) {
  const [step, setStep] = useState(0);
  const [known, setKnown] = useState<number[]>(p.initialKnown);
  const [showTranslation, setShowTranslation] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const [marks, setMarks] = useState<Record<MarkKind, boolean>>({ expr: true, grammar: true });
  const [pending, start] = useTransition();

  const quiz = useMemo(
    () =>
      p.expressions.map((e, i) => {
        const others = shuffle(p.expressions.filter((x) => x.position !== e.position), i + 7).slice(0, 3);
        return { e, options: shuffle([e, ...others], i + 13).map((o) => o.position) };
      }),
    [p.expressions],
  );

  const toggleKnown = (pos: number) => {
    const next = known.includes(pos) ? known.filter((k) => k !== pos) : [...known, pos];
    setKnown(next);
    start(() => savePrep({ setId: p.setId, known: next }));
  };

  const finishQuiz = () => {
    const missed = quiz.filter((q) => answers[q.e.position] !== q.e.position).map((q) => q.e.position);
    setChecked(true);
    start(() => savePrep({ setId: p.setId, known, missed, score: quiz.length - missed.length, completed: true }));
  };

  const lines: { speaker: string; name?: string; ja: string; en: string }[] = p.body?.lines ?? [];
  // The expressions and the grammar point, marked where they appear in the dialogue or article.
  const rules = useMemo<MarkRule[]>(
    () =>
      [
        ...p.expressions.map((e) => ({ kind: "expr" as const, forms: formsOf(e.expression, e.reading), title: `${e.expression} — ${e.meaning_en}` })),
        ...(p.grammar ? [{ kind: "grammar" as const, forms: formsOf(p.grammar.pattern), title: p.grammar.pattern }] : []),
      ].filter((r) => marks[r.kind] && r.forms.length),
    [p.expressions, p.grammar, marks],
  );
  const furiganaLines = useMemo(() => (p.furigana ? markHtml(p.furigana, rules, (k) => MARK[k]).split("\n") : []), [p.furigana, rules]);
  const marked = (text: string) =>
    markText(text, rules).map((x, i) =>
      x.mark ? (
        <mark key={i} className={MARK[x.mark.kind]} title={x.mark.title}>
          {x.text}
        </mark>
      ) : (
        x.text
      ),
    );

  return (
    <div className="space-y-6">
      <div>
        <Link href="/home" className="text-sm text-stone-500 hover:text-stone-800">
          ← Home
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-[1.75rem]">{p.title}</h1>
        <ol className="mt-4 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))` }}>
          {STEPS.map((s, i) => (
            <li key={s}>
              <button onClick={() => setStep(i)} className="group flex w-full flex-col gap-1.5 text-left" aria-current={i === step ? "step" : undefined}>
                <span className={`h-1.5 w-full rounded-full transition ${i < step ? "bg-brand/60" : i === step ? "bg-brand" : "bg-stone-200 group-hover:bg-stone-300"}`} />
                <span className={`hidden text-xs sm:block ${i === step ? "font-semibold text-stone-900" : "text-stone-500"}`}>{s}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      {step === STEP.scene && (
        <Card title="The scene">
          <p className="whitespace-pre-line">{p.intro}</p>
          {p.body?.culture_en ? (
            <div className="mt-4 rounded-xl bg-brand-soft p-4 text-sm ring-1 ring-brand-muted">
              <div className="font-medium">Culture point</div>
              <p>{p.body.culture_en}</p>
            </div>
          ) : null}
        </Card>
      )}

      {step === STEP.read && (
        <Card title={p.materialType === "dialogue" ? "Dialogue" : "Article"}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Audio src={p.audio["body:"]} />
            {/* The two colours, each a switch. */}
            <div className="flex gap-2 text-sm" role="group" aria-label="Highlights">
              {(
                [
                  ["expr", "Expressions"],
                  ["grammar", "Grammar"],
                ] as const
              ).map(([k, label]) =>
                k === "grammar" && !p.grammar ? null : (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={marks[k]}
                    onClick={() => setMarks((m) => ({ ...m, [k]: !m[k] }))}
                    className={`rounded-full px-3 py-1 font-medium ring-1 transition ${marks[k] ? `${MARK[k]} ring-transparent` : "bg-white text-stone-400 ring-stone-200"}`}
                  >
                    {label}
                  </button>
                ),
              )}
            </div>
          </div>
          <div className="jp text-lg">
            {p.materialType === "dialogue" ? (
              <table className="w-full">
                <tbody>
                  {lines.map((l, i) => (
                    <tr key={i} className="align-top">
                      <td className="w-24 pr-3 text-sm font-medium text-stone-500">{l.name || l.speaker}</td>
                      <td>
                        {furiganaLines[i] ? <span dangerouslySetInnerHTML={{ __html: furiganaLines[i] }} /> : marked(l.ja)}
                        {showTranslation ? <div className="text-sm text-stone-500">{l.en}</div> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : p.furigana ? (
              <div dangerouslySetInnerHTML={{ __html: furiganaLines.join("\n") }} />
            ) : (
              (p.body?.paragraphs ?? []).map((t: string, i: number) => <p key={i}>{marked(t)}</p>)
            )}
          </div>
          {p.body?.source_line ? <p className="mt-3 text-xs text-stone-500">{p.body.source_line}</p> : null}
          <button className={`${secondaryButtonClass} mt-4`} onClick={() => setShowTranslation((v) => !v)}>
            {showTranslation ? "Hide translation" : "Show translation"}
          </button>
          {showTranslation && p.materialType !== "dialogue" ? (
            <p className="mt-3 whitespace-pre-line text-sm text-stone-600">{p.translation}</p>
          ) : null}
          {p.body?.style_switch?.length ? (
            <div className="mt-6">
              <h3 className="font-medium">Style switch</h3>
              <ul className="jp mt-2 space-y-2 text-sm">
                {p.body.style_switch.map((s: { original_ja: string; switched_ja: string; note_en: string }, i: number) => (
                  <li key={i}>
                    {s.original_ja} ⇔ {s.switched_ja} <span className="text-stone-500">— {s.note_en}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      )}

      {step === STEP.expressions && (
        <Card title={`${p.expressions.length} expressions`}>
          <p className="mb-4 text-sm text-stone-600">Mark the ones you already know — the AI practice will focus on the others.</p>
          <ul className="divide-y divide-stone-100">
            {p.expressions.map((e) => (
              <li key={e.position} className="flex flex-wrap items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="jp text-lg font-medium">
                    {e.expression} <span className="text-sm text-stone-500">{e.reading}</span>
                  </div>
                  <div className="text-sm">{e.meaning_en}</div>
                  <div className="jp text-sm text-stone-600">
                    {e.example_ja} <span className="text-stone-400">— {e.example_en}</span>
                  </div>
                </div>
                <Audio src={p.audio[`expression:${e.position}`]} />
                <button
                  onClick={() => toggleKnown(e.position)}
                  className={`rounded-full px-3 py-1 text-xs ${known.includes(e.position) ? "bg-green-100 text-green-800" : "bg-stone-100"}`}
                >
                  {known.includes(e.position) ? "✓ I know this" : "I already know this"}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {step === STEP.grammar && (
        <Card title={p.grammar ? `Grammar: ${p.grammar.pattern}` : "Grammar"}>
          {p.grammar ? (
            <>
              <p className="whitespace-pre-line">{p.grammar.explanation_en}</p>
              <ul className="jp mt-4 space-y-1">
                {p.grammar.examples.map((x, i) => (
                  <li key={i}>
                    {x.ja} <span className="text-sm text-stone-500">— {x.en}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>No grammar point in this lesson.</p>
          )}
        </Card>
      )}

      {step === STEP.check && (
        <Card title="Quick check">
          <p className="mb-4 text-sm text-stone-600">Pick the Japanese for each meaning.</p>
          <ol className="space-y-4">
            {quiz.map(({ e, options }, i) => (
              <li key={e.position}>
                <div className="font-medium">
                  {i + 1}. {e.meaning_en}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {options.map((pos) => {
                    const o = p.expressions.find((x) => x.position === pos)!;
                    const chosen = answers[e.position] === pos;
                    const tone = checked
                      ? pos === e.position
                        ? "border-green-500 bg-green-50"
                        : chosen
                          ? "border-red-400 bg-red-50"
                          : "border-stone-200"
                      : chosen
                        ? "border-brand bg-brand-soft"
                        : "border-stone-200";
                    return (
                      <button
                        key={pos}
                        disabled={checked}
                        onClick={() => setAnswers((a) => ({ ...a, [e.position]: pos }))}
                        className={`jp rounded-lg border px-3 py-1 ${tone}`}
                      >
                        {o.expression}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
          <h3 className="mt-6 font-medium">Comprehension</h3>
          <ol className="jp mt-2 space-y-2 text-sm">
            {p.comprehension.map((q, i) => (
              <li key={i}>
                <details>
                  <summary>{q.question_ja}</summary>
                  <div className="text-stone-600">{q.answer_ja}</div>
                </details>
              </li>
            ))}
          </ol>
          {!checked ? (
            <button className={`${buttonClass} mt-6`} disabled={pending} onClick={finishQuiz}>
              Check answers
            </button>
          ) : (
            <button className={`${buttonClass} mt-6`} onClick={() => setStep(STEP.done)}>
              Continue
            </button>
          )}
        </Card>
      )}

      {step === STEP.done && (
        <Card title="Prep done 🎉">
          <p className="mb-4">Next: rehearse with your AI partner before the lesson.</p>
          <Link href="/home" className={buttonClass}>
            Back to this week
          </Link>
        </Card>
      )}

      {step < STEP.check && (
        <div className="flex justify-end">
          <button className={buttonClass} onClick={() => setStep((s) => s + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
