import { BookOpen, Bot, CalendarCheck, Check, Layers, type LucideIcon, Video } from "lucide-react";
import Link from "next/link";
import type { PathUnit } from "@/lib/path";
import { fmtLive } from "../roadmap/path-view";
import { StartPractice } from "./start-practice";

const STEPS: { title: string; icon: LucideIcon }[] = [
  { title: "Prepare", icon: BookOpen },
  { title: "Practise", icon: Bot },
  { title: "Review", icon: Layers },
];
const heroLink = "inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-strong shadow-sm hover:bg-brand-soft";

/** What the next lesson's node opens: the one thing to do, with its three steps underneath. */
export function LessonCard(props: { number: number; setTitle: string; setCode: string; done: boolean[]; activePractice: string | null; canStart: boolean }) {
  const { done } = props;
  const step = done.findIndex((d) => !d) + 1 || 3;
  const title = step === 1 ? `Prepare lesson ${props.number}` : step === 2 ? "Practise with the AI" : "Review the lesson";
  const review = `/review?lesson=${props.setCode}`;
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
  else
    action = (
      <Link href={review} className={heroLink}>
        <Layers className="size-4" aria-hidden /> Start review
      </Link>
    );
  const href = [`/sets/${props.setCode}/prep`, props.activePractice ? `/practice/${props.activePractice}` : null, review];

  return (
    <section className="relative w-full rounded-3xl bg-gradient-to-br from-brand via-[#e8590c] to-orange-400 text-left text-white shadow-[var(--shadow-lift)]">
      <span aria-hidden className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 bg-brand" />
      <div className="p-5">
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        <p className="mt-1.5 truncate text-sm text-white/80">{props.setTitle}</p>
        {action ? <div className="mt-5">{action}</div> : null}
      </div>
      <ol className="grid grid-cols-3 overflow-hidden rounded-b-3xl border-t border-white/20 bg-black/5">
        {STEPS.map((st, i) => {
          const Icon = done[i] ? Check : st.icon;
          const isNext = step === i + 1 && !done[i];
          const inner = (
            <>
              <span
                className={`flex size-8 items-center justify-center rounded-full ${done[i] ? "bg-white text-emerald-600" : isNext ? "bg-white text-brand-strong" : "bg-white/20 text-white"}`}
              >
                <Icon className="size-4" strokeWidth={done[i] ? 3 : 2} aria-hidden />
              </span>
              <span className="mt-1.5 text-xs font-semibold sm:text-sm">{st.title}</span>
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

/** What a lesson held for a Live opens: the Lives to do, as the way on. */
export function LivesCard({ units, tz }: { units: PathUnit[]; tz: string }) {
  if (!units.length) return null;
  return (
    <section className="relative w-full rounded-3xl bg-gradient-to-br from-stone-800 to-stone-900 text-left text-white shadow-[var(--shadow-lift)]">
      <span aria-hidden className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 bg-stone-800" />
      <div className="p-5">
        <h2 className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
          <Video className="size-6 text-orange-300" aria-hidden /> Do a Live to go on
        </h2>
      </div>
      <ul className="border-t border-white/15">
        {units.map((u, i) => {
          const b = u.live.booking;
          const soon = b && new Date(b.startsAt).getTime() - Date.now() < 15 * 60_000;
          return (
            <li key={u.id} className={`flex items-center justify-between gap-3 px-5 py-4 ${i ? "border-t border-white/10" : ""}`}>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white/60">Unit {u.position}</p>
                <p className="truncate font-semibold">{u.title}</p>
                {b ? (
                  <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-orange-200">
                    <CalendarCheck className="size-4" aria-hidden /> {fmtLive(b.startsAt, tz)}
                  </p>
                ) : null}
              </div>
              {b && soon && b.meetingUrl ? (
                <a href={b.meetingUrl} target="_blank" rel="noreferrer" className={heroLink}>
                  <Video className="size-4" aria-hidden /> Join
                </a>
              ) : (
                <Link href={`/live/${u.id}`} className={b ? "rounded-xl px-3 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/25 hover:bg-white/10" : heroLink}>
                  {b ? "Change" : "Book"}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
