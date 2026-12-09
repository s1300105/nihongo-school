import { ArrowRight, BookOpen, Bot, CalendarCheck, Check, ChevronDown, Layers, Lock, type LucideIcon, Star, Video } from "lucide-react";
import Link from "next/link";
import { Pop } from "@/components/pop";
import { ScrollToNext } from "./scroll-to-next";
import { type PathLesson, type PathUnit, STEP_KEYS, STEP_LABEL, type StepKey } from "@/lib/path";

const STEP_ICON: Record<StepKey, LucideIcon> = {
  prep: BookOpen,
  practice: Bot,
  review: Layers,
};

export const fmtDay = (day: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
    ...opts,
    timeZone: "UTC",
  });

/** A Live's time, short: "Wed 10 Dec, 20:00". */
export const fmtLive = (at: string, tz: string) =>
  new Date(at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: tz });

/** Each unit gets its own colour, as in a game map. Literal class names, so Tailwind keeps them. */
const COLORS = [
  {
    banner: "from-brand to-orange-500",
    node: "bg-brand",
    edge: "shadow-[0_6px_0_#9a3412]",
    text: "text-brand-strong",
    ring: "ring-brand/25",
  },
  {
    banner: "from-emerald-500 to-teal-500",
    node: "bg-emerald-500",
    edge: "shadow-[0_6px_0_#047857]",
    text: "text-emerald-700",
    ring: "ring-emerald-500/25",
  },
  {
    banner: "from-sky-500 to-indigo-500",
    node: "bg-sky-500",
    edge: "shadow-[0_6px_0_#0369a1]",
    text: "text-sky-700",
    ring: "ring-sky-500/25",
  },
  {
    banner: "from-violet-500 to-fuchsia-500",
    node: "bg-violet-500",
    edge: "shadow-[0_6px_0_#6d28d9]",
    text: "text-violet-700",
    ring: "ring-violet-500/25",
  },
  {
    banner: "from-amber-500 to-orange-400",
    node: "bg-amber-500",
    edge: "shadow-[0_6px_0_#b45309]",
    text: "text-amber-700",
    ring: "ring-amber-500/25",
  },
  {
    banner: "from-rose-500 to-pink-500",
    node: "bg-rose-500",
    edge: "shadow-[0_6px_0_#be123c]",
    text: "text-rose-700",
    ring: "ring-rose-500/25",
  },
] as const;
export const unitColor = (u: Pick<PathUnit, "index">) => COLORS[u.index % COLORS.length];

/** The path winds left and right, one lesson after another. */
const OFFSETS = [0, 56, 84, 56, 0, -56, -84, -56];

function lessonHref(x: PathLesson) {
  if (!x.set) return null;
  if (x.status === "current") return null;
  // A cleared lesson opens its review; one with steps left opens its preparation.
  if (x.status === "done") return `/review?lesson=${x.set.code}`;
  if (x.status === "open") return `/sets/${x.set.code}/prep`;
  return null;
}

/** A lesson as a round button. */
export function LessonNode({ x, color, size = "lg" }: { x: PathLesson; color: ReturnType<typeof unitColor>; size?: "lg" | "sm" }) {
  const box = size === "lg" ? "size-[4.5rem]" : "size-11";
  const icon = size === "lg" ? "size-7" : "size-5";
  const num = size === "lg" ? "text-xl" : "text-sm";
  let cls: string;
  let inner: React.ReactNode;
  switch (x.status) {
    case "done":
      cls = `${color.node} ${color.edge} text-white`;
      inner = <Check className={icon} strokeWidth={3} aria-hidden />;
      break;
    case "current":
      cls = `${color.node} ${color.edge} text-white ring-8 ${color.ring}`;
      inner = <Star className={icon} fill="currentColor" aria-hidden />;
      break;
    case "open":
      cls = "bg-white text-amber-700 ring-4 ring-amber-300 shadow-[0_6px_0_#fcd34d]";
      inner = <span className={`font-bold ${num}`}>{x.number}</span>;
      break;
    case "waiting":
      cls = "bg-white text-amber-600 ring-8 ring-amber-200 shadow-[0_6px_0_#fcd34d]";
      inner = <Lock className={size === "lg" ? "size-6" : "size-4"} aria-hidden />;
      break;
    default:
      cls = "bg-stone-200 text-stone-400 shadow-[0_6px_0_#d6d3d1]";
      inner = <Lock className={size === "lg" ? "size-6" : "size-4"} aria-hidden />;
  }
  return <span className={`flex ${box} items-center justify-center rounded-full transition ${cls}`}>{inner}</span>;
}

/** Under a node: only how far a started lesson is (the node's look says the rest). */
function lessonNote(x: PathLesson) {
  if (x.status === "open") return `${x.doneCount}/${STEP_KEYS.length}`;
  return null;
}

/** The panel a node opens: a small white card with a notch pointing up at the node. */
export function NodePanel({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <div className={`relative rounded-2xl p-4 text-center shadow-[var(--shadow-lift)] ring-1 ${dark ? "bg-stone-900 text-white ring-stone-800" : "bg-white ring-stone-200/80"}`}>
      <span aria-hidden className={`absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 ${dark ? "bg-stone-900" : "border-t border-l border-stone-200/80 bg-white"}`} />
      {children}
    </div>
  );
}

const panelButton = "mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm";

/** The three steps of a lesson as small round marks. */
function StepDots({ x }: { x: PathLesson }) {
  return (
    <ol className="mt-3 flex justify-center gap-2">
      {STEP_KEYS.map((k) => {
        const Icon = x.steps[k] ? Check : STEP_ICON[k];
        return (
          <li key={k} title={STEP_LABEL[k]} className={`flex size-8 items-center justify-center rounded-full ${x.steps[k] ? "bg-emerald-500 text-white" : "bg-stone-100 text-stone-400"}`}>
            <Icon className="size-4" strokeWidth={x.steps[k] ? 3 : 2} aria-label={STEP_LABEL[k]} />
          </li>
        );
      })}
    </ol>
  );
}

/** What a lesson node opens (the next lesson's panel comes from the page). */
function LessonPanel({ x, color }: { x: PathLesson; color: ReturnType<typeof unitColor> }) {
  const href = lessonHref(x);
  return (
    <NodePanel>
      <p className="text-xs font-semibold text-stone-500">Lesson {x.number}</p>
      <p className="mt-0.5 font-semibold text-stone-900">{x.set && x.status !== "locked" ? x.set.title : <Lock className="mx-auto mt-1 size-5 text-stone-400" aria-label="Locked" />}</p>
      {x.status === "done" || x.status === "open" ? <StepDots x={x} /> : null}
      {href ? (
        <Link href={href} className={`${panelButton} ${x.status === "done" ? "bg-stone-100 text-stone-800 hover:bg-stone-200" : `${color.node} text-white hover:brightness-105`}`}>
          {x.status === "done" ? (
            <>
              <Layers className="size-4" aria-hidden /> Review
            </>
          ) : (
            <>
              Continue <ArrowRight className="size-4" aria-hidden />
            </>
          )}
        </Link>
      ) : null}
    </NodePanel>
  );
}

/** The Live at the end of a unit: a wider button with a camera, in the unit's colour once it can be booked. */
export function LiveNode({ u, tz }: { u: PathUnit; tz: string }) {
  const c = unitColor(u);
  const { state, booking } = u.live;
  const look = {
    locked: "bg-stone-200 text-stone-400 shadow-[0_6px_0_#d6d3d1]",
    ready: `${c.node} ${c.edge} text-white ring-8 ${c.ring}`,
    booked: `bg-white ${c.text} ring-4 ${c.ring} shadow-[0_6px_0_#e7e5e4]`,
    done: `${c.node} ${c.edge} text-white`,
  }[state];
  const Icon = state === "booked" ? CalendarCheck : state === "done" ? Check : Video;
  const soon = booking && new Date(booking.startsAt).getTime() - Date.now() < 15 * 60_000;
  const node = (
    <span className={`flex h-[4.5rem] w-28 items-center justify-center gap-1.5 rounded-[1.75rem] text-lg font-bold transition hover:brightness-105 ${look}`}>
      <Icon className="size-6" strokeWidth={state === "done" ? 3 : 2} aria-hidden />
      {state === "done" ? <Video className="size-5" aria-hidden /> : null}
    </span>
  );
  const lessonsDone = u.items.filter((x) => x.status === "done").length;
  return (
    <div className="flex flex-col items-center pt-2" data-live={state}>
      <Pop trigger={node} label={`Unit ${u.position} Live`} panelClass="w-72">
        <NodePanel dark>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/60">
            <Video className="size-3.5" aria-hidden /> Unit {u.position} Live
          </p>
          {state === "locked" ? (
            <ol className="mt-3 flex justify-center gap-1.5" aria-label={`${lessonsDone} of ${u.items.length} lessons done`}>
              {u.items.map((x) => (
                <li key={x.key} className={`size-3 rounded-full ${x.status === "done" ? c.node : "bg-white/20"}`} />
              ))}
            </ol>
          ) : booking && state === "booked" ? (
            <>
              <p className="mt-1 text-lg font-bold">{fmtLive(booking.startsAt, tz)}</p>
              {booking.teacher ? <p className="text-sm text-white/70">{booking.teacher}</p> : null}
            </>
          ) : null}
          {state === "ready" ? (
            <Link href={`/live/${u.id}`} className={`${panelButton} bg-white text-stone-900 hover:bg-stone-100`}>
              <CalendarCheck className="size-4" aria-hidden /> Book
            </Link>
          ) : state === "booked" && soon && booking?.meetingUrl ? (
            <a href={booking.meetingUrl} target="_blank" rel="noreferrer" className={`${panelButton} bg-white text-stone-900 hover:bg-stone-100`}>
              <Video className="size-4" aria-hidden /> Join
            </a>
          ) : state === "booked" ? (
            <Link href={`/live/${u.id}`} className={`${panelButton} text-white/90 ring-1 ring-white/25 hover:bg-white/10`}>
              Change
            </Link>
          ) : state === "done" && booking ? (
            <Link href={`/review?live=${booking.lessonId}`} className={`${panelButton} bg-white text-stone-900 hover:bg-stone-100`}>
              <Layers className="size-4" aria-hidden /> Review
            </Link>
          ) : null}
        </NodePanel>
      </Pop>
    </div>
  );
}

/** A unit's colour band: its name and count; the goal and focus open on a click. */
function UnitBanner({ u }: { u: PathUnit }) {
  const c = unitColor(u);
  return (
    <details className={`group sticky top-[4.25rem] z-20 rounded-2xl lg:top-4 bg-gradient-to-br ${c.banner} text-white shadow-[var(--shadow-lift)]`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:px-5 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white/80">Unit {u.position}</p>
          <h3 className="mt-0.5 truncate text-lg font-bold tracking-tight sm:text-xl">{u.title}</h3>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {u.state === "done" ? (
            <span className="inline-flex size-7 items-center justify-center rounded-full bg-white/25" aria-label="Complete">
              <Check className="size-4" strokeWidth={3} aria-hidden />
            </span>
          ) : (
            <span className="text-sm font-semibold">
              {u.done}/{u.items.length}
            </span>
          )}
          <ChevronDown className="size-5 text-white/80 transition group-open:rotate-180" aria-label="Details" />
        </div>
      </summary>
      <div className="-mt-1 px-4 pb-4 sm:px-5">
        <p className="text-sm text-white/90">{u.goal}</p>
        {u.focus.length ? (
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {u.focus.map((f) => (
              <li key={f} className="jp rounded-full bg-white/20 px-2 py-0.5 text-xs leading-5 font-medium">
                {f}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </details>
  );
}

/**
 * The whole rank as a winding path of lessons, unit by unit, each ending in a Live; `goal` is the stop after
 * the last unit, `currentPanel` what the next lesson opens. A node shows only its look; a click opens the rest.
 */
export function LessonPath({ units, tz, goal, currentPanel }: { units: PathUnit[]; tz: string; goal?: React.ReactNode; currentPanel?: React.ReactNode }) {
  return (
    <div className="space-y-8">
      {units.map(render)}
      {goal}
      <ScrollToNext />
    </div>
  );

  function render(u: PathUnit) {
    const c = unitColor(u);
    const lessons = (
      <ol className="flex flex-col items-center gap-6 pb-2">
        {u.items.map((x) => {
          const current = x.status === "current" || x.status === "waiting";
          const shift = { transform: `translateX(${OFFSETS[(x.number - 1) % OFFSETS.length]}px)` };
          const node = (
            <span className="relative flex flex-col items-center">
              {x.status === "current" ? (
                <span className={`absolute -top-11 animate-bounce rounded-xl bg-white px-3 py-1.5 text-sm font-bold ${c.text} shadow-md ring-1 ring-stone-200`}>
                  {x.doneCount ? "Continue" : "Start"}
                  <span aria-hidden className="absolute -bottom-1 left-1/2 size-2.5 -translate-x-1/2 rotate-45 border-r border-b border-stone-200 bg-white" />
                </span>
              ) : null}
              <LessonNode x={x} color={c} />
              {lessonNote(x) ? <span className="mt-1.5 text-xs font-semibold text-stone-500">{lessonNote(x)}</span> : null}
            </span>
          );
          return (
            <li key={x.key} id={current ? "this-week" : undefined} className={`w-full scroll-mt-28 ${x.status === "current" ? "pt-10" : ""}`}>
              <Pop trigger={node} label={`Lesson ${x.number}${x.set && x.status !== "locked" ? `: ${x.set.title}` : ""}`} triggerStyle={shift} className="flex flex-col items-center" panelClass={current && currentPanel ? "w-[22rem]" : "w-72"}>
                {current && currentPanel ? currentPanel : <LessonPanel x={x} color={c} />}
              </Pop>
            </li>
          );
        })}
        <li className="w-full">
          <LiveNode u={u} tz={tz} />
        </li>
      </ol>
    );
    const label = `Unit ${u.position}: ${u.title}`;
    return (
      <section key={u.id} aria-label={label} className="space-y-6">
        <UnitBanner u={u} />
        {lessons}
      </section>
    );
  }
}
