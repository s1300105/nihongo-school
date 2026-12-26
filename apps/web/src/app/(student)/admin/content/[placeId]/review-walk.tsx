"use client";

import "@fontsource/klee-one/600.css";
import { Check, ChevronLeft, ChevronRight, Phone } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { btn } from "@/components/game/ui";
import { FixView } from "@/components/play/homework";
import { GrammarButton, GrammarSheet } from "@/components/play/grammar-sheet";
import { MarkView } from "@/components/play/notebook";
import { RecallView } from "@/components/play/recall";
import { ScriptProvider, Shown as ShownText, type ScriptGateData } from "@/components/play/script";
import { stopSpeaking } from "@/components/play/sound";
import {
  type Answer,
  BuildView,
  ChoiceView,
  ComprehendView,
  FillView,
  IntroView,
  KanaView,
  ListenView,
  MatchView,
  MemoryView,
  PictureView,
  SayView,
  SpotView,
  StoryView,
  TipView,
  TrueFalseView,
  TypeView,
} from "@/components/play/views";
import { LessonCode } from "@/components/lesson-code";
import { GlossaryProvider } from "@/components/word-card";
import { forEveryone, SCOPE_LABEL, shownOf, stepCode, type Review, type Scope, type Step } from "@/lib/admin-review";
import type { GlossEntry } from "@/lib/glossary";
import type { GrammarNote, LessonGrammar } from "@/lib/lesson/grammar";
import { CHARACTERS } from "@/lib/mascot";
import { buildAccepts, buildIsRight, type Exercise, isGraded } from "@/lib/lesson/build";
import type { BuiltCall } from "@/lib/syllabus/content";
import { ReviewPanel, statusOf, StatusDot, useReviews } from "./review-panel";

/** Who speaks in a call or a meeting, by the name students see (N4's guests too). */
const nameOf = (who: string) => (CHARACTERS as Record<string, { name: string } | undefined>)[who]?.name ?? who;

/** The call as text, for the review's snapshot. */
const callText = (call: BuiltCall) => call.lines.map((l) => (l.who === "you" ? `あなた：${l.ja}` : `${nameOf(l.who)}：${l.ja}`)).join(" / ");

/**
 * A place walked through step by step as a student meets it (its lessons, the phone call, Kappa's notebook),
 * each screen shown with the lesson's own parts, a Check button as in the lesson, and a review panel under it.
 * The list beside it shows every step in order with its review.
 */
export function ReviewWalk({
  placeId,
  code,
  start,
  steps,
  call,
  meet,
  glossary,
  glossaries,
  gates,
  grammar,
  reviews: initial,
  search,
}: {
  placeId: string;
  code: string; // the place's (lib/lesson/code.ts)
  start: number; // the screen to open at, unless the search has one
  steps: Step[];
  call: BuiltCall | null;
  meet: BuiltCall | null;
  glossary: GlossEntry[]; // for what comes after the lessons
  glossaries: Record<number, GlossEntry[]>; // by lesson number, as the lesson has it
  gates: Record<number, ScriptGateData | null>; // by lesson number
  grammar: Record<number, LessonGrammar | undefined>; // by lesson number: the points a button opens, where it has them
  reviews: Review[];
  search: { q: string; hits: number[] } | null; // come from the search: the screens with what was looked for
}) {
  const { reviews, set } = useReviews(initial);
  const [at, setAt] = useState(search?.hits[0] ?? start);
  const hits = new Set(search?.hits);
  const nextHit = search?.hits.find((i) => i > at) ?? search?.hits[0];
  const step = steps[at];
  const frame = useRef<HTMLDivElement>(null);
  const go = useCallback(
    (i: number) => {
      stopSpeaking();
      setAt(Math.max(0, Math.min(steps.length - 1, i)));
      // Bring the new screen into view when its top has scrolled away (after saving far below it).
      const top = frame.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) frame.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    },
    [steps.length],
  );
  // ← and → walk the steps (not while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowRight") go(at + 1);
      if (e.key === "ArrowLeft") go(at - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, go]);

  // Opened from the search far down the place: the list beside it opens there too (it scrolls by itself on a wide screen).
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = list.current;
    const on = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && on && nav.scrollHeight > nav.clientHeight) nav.scrollTop += on.getBoundingClientRect().top - nav.getBoundingClientRect().top - nav.clientHeight / 2;
  }, [at]);

  // What counts as checked, and what is left to check: the screens every student gets. A student's own are not all to be
  // seen here, so they are not counted (their sentences are checked at the places they come from).
  const common = steps.filter(forEveryone);
  const done = common.filter((s) => reviews.has(s.key)).length;
  const problems = steps.filter((s) => reviews.get(s.key)?.verdict === "problem" && !reviews.get(s.key)?.resolved).length;
  const open = (s: Step) => forEveryone(s) && !reviews.has(s.key);
  const ahead = steps.findIndex((s, i) => i > at && open(s));
  const nextOpen = ahead >= 0 ? ahead : steps.findIndex((s, i) => i < at && open(s));
  const gate = step?.kind === "exercise" ? (gates[step.lesson] ?? null) : null;

  const points = step?.kind === "exercise" ? grammar[step.lesson] : undefined;
  const notes = (step && points?.of[step.n - 1]?.map((i) => points.notes[i])) || NONE;

  if (!step) return <p className="font-bold text-stone-500">この場所には見せるものがありません。</p>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div ref={frame} className="min-w-0 scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
          <span className="rounded-full bg-stone-100 px-3 py-1 text-stone-600">
            全員共通の確認 {done}/{common.length}
          </span>
          {common.length < steps.length ? <span className="text-stone-400">生徒ごとに変わる画面 {steps.length - common.length}（数えません）</span> : null}
          {problems ? <span className="rounded-full bg-rose-100 px-3 py-1 text-rose-700">未対応の問題 {problems}</span> : null}
          <span className="text-stone-400">← → で前後の画面へ</span>
          {nextOpen >= 0 ? (
            <button type="button" onClick={() => go(nextOpen)} className="ml-auto rounded-xl bg-stone-100 px-3 py-1.5 font-extrabold text-stone-600 hover:bg-stone-200">
              次の未確認へ
            </button>
          ) : null}
        </div>

        {search ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-100 px-4 py-2 text-sm font-extrabold text-stone-800">
            <span className="min-w-0 break-words">
              {search.hits.length
                ? `「${search.q}」が出る画面：${search.hits.length}${hits.has(at) ? `（今は ${search.hits.indexOf(at) + 1} 番目）` : ""}`
                : `「${search.q}」は、この見本の画面には出ません（下の「素材」か、生徒ごとに変わる復習に出ます）。`}
            </span>
            {nextHit !== undefined && nextHit !== at ? (
              <button type="button" onClick={() => go(nextHit)} className="ml-auto rounded-xl bg-white px-3 py-1.5 hover:bg-stone-50">
                次の一致へ
              </button>
            ) : null}
          </div>
        ) : null}

        {/* The screen, as in the lesson */}
        <ScriptProvider gate={gate}>
          <GlossaryProvider entries={(step.kind === "exercise" && glossaries[step.lesson]) || glossary}>
            <Screen key={`${at}`} step={step} call={step.kind === "meet" ? meet : call} index={at} count={steps.length} notes={notes} />
          </GlossaryProvider>
        </ScriptProvider>

        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => go(at - 1)} disabled={at === 0} className={`${btn.white} h-auto px-4 py-2 text-sm`}>
            <ChevronLeft className="size-4" aria-hidden /> 前へ
          </button>
          <span className="flex flex-wrap items-center justify-center gap-2 text-sm font-extrabold text-stone-500">
            <LessonCode code={stepCode(code, step)} />
            {step.part}・{step.n}
            {step.kind === "exercise" ? <ScopeBadge scope={step.scope} /> : null}
          </span>
          <button type="button" onClick={() => go(at + 1)} disabled={at === steps.length - 1} className={`${btn.white} h-auto px-4 py-2 text-sm`}>
            次へ <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>

        <ReviewPanel
          key={step.key}
          placeId={placeId}
          item={step.key}
          shown={shownOf(step, step.kind === "meet" ? (meet ? callText(meet) : "") : call ? callText(call) : "")}
          review={reviews.get(step.key)}
          onChange={(r) => set(step.key, r)}
          onSaved={(verdict) => {
            // "問題なし" moves on to the next screen, as a student would.
            if (verdict === "ok" && at < steps.length - 1) go(at + 1);
          }}
        />
      </div>

      {/* Every step, in order */}
      <nav ref={list} aria-label="画面の一覧" className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto">
        {[...new Set(steps.map((s) => s.part))].map((part) => {
          const mine = steps.map((s, i) => [s, i] as const).filter(([s]) => s.part === part);
          if (!mine.length) return null;
          return (
            <div key={part} className="mb-3">
              <p className="mb-1 text-xs font-black tracking-wider text-stone-400">
                <span className="font-mono text-stone-600">{stepCode(code, mine[0][0])}</span> {part}
              </p>
              <ol className="space-y-0.5">
                {mine.map(([s, i]) => (
                  <li key={s.key + i}>
                    <button
                      type="button"
                      onClick={() => go(i)}
                      aria-current={i === at ? "step" : undefined}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs font-bold ${i === at ? "bg-kappa/15 text-stone-900" : hits.has(i) ? "bg-amber-100 text-stone-800 hover:bg-amber-200" : "text-stone-600 hover:bg-stone-100"}`}
                    >
                      <StatusDot status={statusOf(reviews.get(s.key))} />
                      <span className="w-5 shrink-0 text-right text-stone-400">{s.n}</span>
                      {s.kind === "exercise" && s.scope !== "shared" ? (
                        <span className="shrink-0 rounded bg-amber-100 px-1 text-[0.65rem] font-black text-amber-800">{s.scope === "review" ? "復習" : "2回目"}</span>
                      ) : null}
                      <span className="shrink-0">{s.kind === "call" ? "電話" : s.kind === "meet" ? "出会い" : shownOf(s).kind}</span>
                      {s.kind !== "call" && s.kind !== "meet" && <span className="truncate font-medium text-stone-400">{shownOf(s).text.replace(/^[^：]*：/, "")}</span>}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </nav>
    </div>
  );
}

/** Whether every student gets the screen, or it is made for each. */
const ScopeBadge = ({ scope }: { scope: Scope }) => (
  <span className={`rounded-full px-2.5 py-0.5 text-xs font-black ${scope === "shared" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{SCOPE_LABEL[scope]}</span>
);

const NONE: readonly GrammarNote[] = [];

/** One screen in a frame like the lesson's, with its Check button and feedback bar. */
function Screen({ step, call, index, count, notes }: { step: Step; call: BuiltCall | null; index: number; count: number; notes: readonly GrammarNote[] }) {
  const [reading, setReading] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [result, setResult] = useState<{ right: boolean; correct: string } | null>(null);
  const x = step.kind === "call" || step.kind === "meet" ? null : step.x;
  const graded = x ? isGraded(x) : false;
  const onAnswer = useCallback((a: Answer) => setAnswer(a), []);
  const onDone = useCallback((right: boolean) => setResult({ right, correct: "" }), []);
  const check = () => answer?.ready && setResult({ right: answer.right, correct: answer.correct });
  const checked = !!result;
  const progress = (index + 1) / count;
  const view = useMemo(() => (x ? viewOf(x, checked, onAnswer, onDone, () => setResult({ right: true, correct: "" })) : null), [x, checked, onAnswer, onDone]);

  // The lesson as students see it: a page of Kappa's notebook (components/play/player.tsx).
  return (
    <div className="notebook game overflow-hidden rounded-3xl ring-1 ring-stone-900/[0.08]">
      <div className="flex items-center gap-3 px-5 pt-5">
        <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-[#e2d5b8]">
          <div className="h-full rounded-full bg-[#c8402a]" style={{ width: `${Math.max(3, progress * 100)}%` }} />
        </div>
        <span className="text-xs font-extrabold text-stone-400">{step.kind === "call" ? "電話" : step.kind === "meet" ? "出会い（道で）" : shownOf(step).kind}</span>
      </div>
      <div className="mx-auto w-full max-w-2xl px-4 py-7">{step.kind === "call" || step.kind === "meet" ? call ? <CallTranscript call={call} meet={step.kind === "meet"} /> : null : view}</div>
      {reading ? <GrammarSheet notes={notes} onClose={() => setReading(false)} /> : null}
      {x ? (
        <div className={`border-t px-5 py-4 ${result ? (result.right ? "border-transparent bg-emerald-50" : "border-transparent bg-rose-50") : "border-dashed border-stone-300"}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className={`min-w-0 flex-1 ${result ? (result.right ? "text-emerald-700" : "text-rose-600") : "text-stone-400"}`}>
              {result ? (
                <>
                  <p className="text-xl font-black">{result.right ? "Correct!" : "Not quite"}</p>
                  {!result.right && result.correct ? (
                    <p className="font-bold">
                      <span className="opacity-70">Answer: </span>
                      <span className="jp">
                        <ShownText text={result.correct} readings={x && "readings" in x ? x.readings : undefined} />
                      </span>
                    </p>
                  ) : null}
                  {x?.kind === "choice" && x.note ? (
                    <p className="mt-1 text-sm leading-snug font-semibold opacity-80">
                      <ShownText text={x.note} />
                    </p>
                  ) : null}
                  {notes.length ? <GrammarButton marked={notes.some((n) => n.isNew)} onOpen={() => setReading(true)} /> : null}
                </>
              ) : graded ? (
                <p className="text-sm font-bold">答えて Check を押すと、生徒と同じ表示になります。</p>
              ) : null}
            </div>
            {graded && !result && x.kind !== "match" && x.kind !== "memory" && x.kind !== "say" && x.kind !== "recall" ? (
              <button type="button" onClick={check} disabled={!answer?.ready} className={`${btn.cover} sm:w-44`}>
                Check
              </button>
            ) : result ? (
              <button type="button" onClick={() => (setResult(null), setAnswer(null))} className={`${btn.white} sm:w-44`}>
                もう一度
              </button>
            ) : null}
          </div>
          <p className="jp mt-2 text-xs font-bold text-stone-500">正解：{shownOf(step).answer || "（なし）"}</p>
        </div>
      ) : null}
    </div>
  );
}

function viewOf(x: Exercise, checked: boolean, onAnswer: (a: Answer) => void, onDone: (right: boolean) => void, onSkip: () => void) {
  switch (x.kind) {
    case "intro":
      return <IntroView x={x} />;
    case "kana":
      return <KanaView x={x} />;
    case "story":
      return <StoryView x={x} />;
    case "tip":
      return <TipView x={x} />;
    case "choice":
      return <ChoiceView x={x} checked={checked} onAnswer={onAnswer} />;
    case "listen":
      return <ListenView x={x} checked={checked} onAnswer={onAnswer} onSkip={onSkip} />;
    case "match":
      return <MatchView x={x} onDone={onDone} />;
    case "picture":
      return <PictureView x={x} checked={checked} onAnswer={onAnswer} />;
    case "fill":
      return <FillView x={x} checked={checked} onAnswer={onAnswer} />;
    case "type":
      return <TypeView x={x} checked={checked} onAnswer={onAnswer} />;
    case "spot":
      return <SpotView x={x} checked={checked} onAnswer={onAnswer} />;
    case "fix":
      return <FixView x={x} checked={checked} onAnswer={onAnswer} />;
    case "mark":
      return <MarkView x={x} checked={checked} onAnswer={onAnswer} />;
    case "truefalse":
      return <TrueFalseView x={x} checked={checked} onAnswer={onAnswer} />;
    case "comprehend":
      return <ComprehendView x={x} checked={checked} onAnswer={onAnswer} />;
    case "memory":
      return <MemoryView x={x} onDone={onDone} />;
    case "say":
      return <SayView x={x} onDone={onDone} onSkip={onSkip} />;
    case "recall":
      return <RecallView x={x} onDone={onDone} onSkip={onSkip} />;
    case "build":
      return <BuildView x={x} checked={checked} onAnswer={onAnswer} isRight={(c) => buildIsRight(c, buildAccepts(x))} />;
  }
}

/** The phone call as a chat: the caller's lines, and on your turns what to say, the answer, what else counts, and the wrong choices. */
function CallTranscript({ call, meet = false }: { call: BuiltCall; meet?: boolean }) {
  const name = nameOf(call.from);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-stone-900/[0.06]">
        <span className={`flex size-10 items-center justify-center rounded-full text-white ${meet ? "bg-rose-500" : "bg-kappa"}`}>
          {meet ? <span className="text-xl font-black">!</span> : <Phone className="size-5" aria-hidden />}
        </span>
        <div>
          <p className="font-black">{meet ? `${name} steps out onto the road` : `${name} is calling`}</p>
          <p className="text-sm font-bold text-stone-500">{call.about}</p>
        </div>
      </div>
      {call.new.length ? (
        <p className="text-xs font-bold text-stone-500">
          {meet ? "出会いだけの言葉：" : "電話だけの言葉："}
          {call.new.map((w) => (
            <span key={w.word} className="jp mr-2">
              {w.word}（{w.meaning}）
            </span>
          ))}
        </p>
      ) : null}
      {call.lines.map((l, i) =>
        l.who === "you" ? (
          <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-emerald-50 px-4 py-2.5 ring-1 ring-emerald-200">
            <p className="text-xs font-extrabold text-emerald-700">あなたの番：{l.task}</p>
            <p className="jp mt-0.5 text-lg font-bold">
              <Check className="mr-1 inline size-4 text-emerald-600" aria-hidden />
              {l.ja}
            </p>
            {l.answers.filter((a) => a !== l.ja).length ? <p className="jp text-xs font-bold text-stone-500">ほかに正しい：{l.answers.filter((a) => a !== l.ja).join(" ／ ")}</p> : null}
            <p className="jp text-xs font-bold text-rose-500">違う答え：{l.wrong.join(" ／ ")}</p>
          </div>
        ) : (
          <div key={i} className="max-w-[85%] rounded-2xl rounded-bl-md bg-white px-4 py-2.5 shadow-sm ring-1 ring-stone-900/[0.06]">
            <p className="text-xs font-extrabold text-stone-400">{nameOf(l.who)}</p>
            <p className="jp text-lg font-bold">{l.ja}</p>
            <p className="text-sm text-stone-500">{l.en}</p>
          </div>
        ),
      )}
    </div>
  );
}
