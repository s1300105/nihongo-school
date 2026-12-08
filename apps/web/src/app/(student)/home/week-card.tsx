import { BookOpen, Bot, Check, Layers, type LucideIcon, Video } from "lucide-react";
import Link from "next/link";
import { StartPractice } from "./start-practice";

const STEPS: { title: string; icon: LucideIcon }[] = [
  { title: "Prepare", icon: BookOpen },
  { title: "Practise", icon: Bot },
  { title: "Lesson", icon: Video },
  { title: "Review", icon: Layers },
];

/** This week's lesson on the path: the one thing to do next, with the week's four steps underneath. */
export function WeekCard(props: {
  step: number;
  done: boolean[];
  setTitle: string;
  setCode: string;
  activePractice: string | null;
  canStart: boolean;
  lessonAt: string | null;
  lessonShort: string | null;
  zoom: string | null;
  lessonSoon: boolean;
  due: number;
}) {
  const { step, done } = props;
  const heroLink = "inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-strong shadow-sm hover:bg-brand-soft";
  const complete = done.every(Boolean);
  const title = complete
    ? props.due
      ? `Week done · ${props.due} cards to review`
      : "Week done. Well done!"
    : step === 1
      ? "Prepare this week's set"
      : step === 2
        ? "Practise with the AI"
        : step === 3
          ? props.lessonAt
            ? `Lesson · ${props.lessonAt}`
            : "Your lesson"
          : props.due
            ? `Review ${props.due} cards`
            : "All caught up";
  let action: React.ReactNode = null;
  if (step === 1)
    action = (
      <Link href={`/sets/${props.setCode}/prep`} className={heroLink}>
        <BookOpen className="size-4" aria-hidden /> Start
      </Link>
    );
  else if (step === 2)
    action = props.activePractice ? (
      <Link href={`/practice/${props.activePractice}`} className={heroLink}>
        <Bot className="size-4" aria-hidden /> Continue
      </Link>
    ) : props.canStart ? (
      <StartPractice setCode={props.setCode} label="Start" variant="hero" />
    ) : null;
  else if (step === 3)
    action = props.zoom ? (
      <a href={props.zoom} className={heroLink} target="_blank" rel="noreferrer">
        <Video className="size-4" aria-hidden /> {props.lessonSoon ? "Join now" : "Zoom link"}
      </a>
    ) : null;
  else if (props.due)
    action = (
      <Link href="/review" className={heroLink}>
        <Layers className="size-4" aria-hidden /> Start review
      </Link>
    );

  // Only what the student needs under a step: the lesson time and the cards due.
  const meta = [null, null, done[2] ? null : props.lessonShort, done[3] || !props.due ? null : `${props.due}`];
  const href = [`/sets/${props.setCode}/prep`, props.activePractice ? `/practice/${props.activePractice}` : null, null, "/review"];

  return (
    <section className="w-full overflow-hidden rounded-3xl bg-gradient-to-br from-brand via-[#e8590c] to-orange-400 text-left text-white shadow-[var(--shadow-lift)]">
      <div className="flex items-center justify-between gap-6 p-5 sm:p-6">
        <div className="min-w-0">
          <h2 className=" text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
          <p className="mt-1.5 truncate text-sm text-white/80">{props.setTitle}</p>
          {action ? <div className="mt-5">{action}</div> : null}
        </div>
      </div>
      <ol className="grid grid-cols-4 border-t border-white/20 bg-black/5">
        {STEPS.map((st, i) => {
          const Icon = done[i] ? Check : st.icon;
          const isNext = !complete && step === i + 1 && !done[i];
          const inner = (
            <>
              <span
                className={`flex size-8 items-center justify-center rounded-full ${done[i] ? "bg-white text-emerald-600" : isNext ? "bg-white text-brand-strong" : "bg-white/20 text-white"}`}
              >
                <Icon className="size-4" strokeWidth={done[i] ? 3 : 2} aria-hidden />
              </span>
              <span className="mt-1.5 text-xs font-semibold sm:text-sm">{st.title}</span>
              {meta[i] ? <span className="mt-0.5 truncate rounded-full bg-white/20 px-2 text-[11px] font-semibold">{meta[i]}</span> : null}
            </>
          );
          const cls = `flex min-w-0 flex-col items-center px-1 py-3 text-center ${i ? "border-l border-white/15" : ""} ${isNext ? "bg-white/10" : ""}`;
          return (
            <li key={st.title} className="min-w-0">
              {href[i] ? (
                <Link href={href[i]!} className={`${cls} hover:bg-white/10`}>
                  {inner}
                </Link>
              ) : (
                <div className={cls}>{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
