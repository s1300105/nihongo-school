import { ArrowRight, BookOpen, Bot, CalendarCheck, Check, Layers, Lock, type LucideIcon, Star, Video } from "lucide-react";
import Link from "next/link";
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

/** The Live at the end of a unit: a wider button with a camera, in the unit's colour once it can be booked. */
export function LiveNode({ u, tz }: { u: PathUnit; tz: string }) {
  const c = unitColor(u);
  const { state, booking } = u.live;
  const href = state === "done" && booking ? `/review?live=${booking.lessonId}` : state === "locked" ? null : `/live/${u.id}`;
  const look = {
    locked: "bg-stone-200 text-stone-400 shadow-[0_6px_0_#d6d3d1]",
    ready: `${c.node} ${c.edge} text-white ring-8 ${c.ring}`,
    booked: `bg-white ${c.text} ring-4 ${c.ring} shadow-[0_6px_0_#e7e5e4]`,
    done: `${c.node} ${c.edge} text-white`,
  }[state];
  const Icon = state === "booked" ? CalendarCheck : state === "done" ? Check : Video;
  const label = { locked: "Live", ready: "Book", booked: booking ? fmtLive(booking.startsAt, tz) : "Booked", done: "Live" }[state];
  const node = (
    <>
      <span className={`flex h-[4.5rem] w-28 items-center justify-center gap-1.5 rounded-[1.75rem] text-lg font-bold transition ${look}`}>
        <Icon className="size-6" strokeWidth={state === "done" ? 3 : 2} aria-hidden />
        {state === "done" ? <Video className="size-5" aria-hidden /> : null}
      </span>
      <span className={`mt-2.5 block text-center text-sm font-semibold ${state === "ready" ? c.text : "text-stone-700"}`}>{label}</span>
      {state === "booked" && booking?.teacher ? <span className="block text-center text-xs text-stone-500">{booking.teacher}</span> : null}
    </>
  );
  return (
    <div className="flex flex-col items-center pt-2" data-live={state}>
      {href ? (
        <Link href={href} className="flex flex-col items-center hover:[&>span:first-child]:brightness-105" aria-label={`Unit ${u.position} Live`}>
          {node}
        </Link>
      ) : (
        node
      )}
    </div>
  );
}

function StepChips({ x, light = false }: { x: PathLesson; light?: boolean }) {
  return (
    <ul className="flex flex-wrap justify-center gap-1.5">
      {STEP_KEYS.map((k) => {
        const Icon = STEP_ICON[k];
        const on = x.steps[k];
        return (
          <li
            key={k}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
              on ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : light ? "bg-white text-stone-500 ring-stone-200" : "bg-stone-50 text-stone-500 ring-stone-200"
            }`}
          >
            {on ? <Check className="size-3" aria-hidden /> : <Icon className="size-3" aria-hidden />}
            {STEP_LABEL[k]}
          </li>
        );
      })}
    </ul>
  );
}

/** The card under this week's lesson: what it is, the four steps, and one button. */
function CurrentCard({ x, total, color }: { x: PathLesson; total: number; color: ReturnType<typeof unitColor> }) {
  return (
    <div className="relative mt-4 w-72 rounded-2xl border border-stone-200/80 bg-white p-4 text-center shadow-[var(--shadow-lift)]">
      <span aria-hidden className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rotate-45 border-t border-l border-stone-200/80 bg-white" />
      <p className="font-semibold text-stone-900">{x.set?.title}</p>
      <div className="mt-3">
        <StepChips x={x} />
      </div>
      <Link href="/home" className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-strong">
        {x.doneCount ? "Continue" : "Start"} <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}

function UnitBanner({ u }: { u: PathUnit }) {
  const c = unitColor(u);
  return (
    <div className={`sticky top-[4.25rem] z-20 rounded-2xl lg:top-4 bg-gradient-to-br ${c.banner} p-4 text-white shadow-[var(--shadow-lift)] sm:p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white/80">Unit {u.position}</p>
          <h3 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">{u.title}</h3>
          <p className="mt-1 text-sm text-white/90">{u.goal}</p>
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
        <div className="shrink-0 text-right">
          {u.state === "done" ? (
            <span className="inline-flex size-7 items-center justify-center rounded-full bg-white/25" aria-label="Complete">
              <Check className="size-4" strokeWidth={3} aria-hidden />
            </span>
          ) : null}
          <p className="mt-2 text-sm font-semibold">
            {u.done}/{u.items.length}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * The whole rank as a winding path of lessons, unit by unit, each ending in a Live; `goal` is the stop after
 * the last unit, `currentSlot` the card under the next lesson.
 */
export function LessonPath({ units, tz, goal, currentSlot }: { units: PathUnit[]; tz: string; goal?: React.ReactNode; currentSlot?: React.ReactNode }) {
  const total = units.reduce((a, u) => a + u.items.length, 0);
  const at = units.findIndex((u) => u.state === "current");
  return (
    <div className="space-y-8">
      {groupFolded(units, at).map((run) =>
        run.folded ? (
          <div key={run.key} className="space-y-2">
            {run.units.map((u) => render(u, units.indexOf(u)))}
          </div>
        ) : (
          render(run.units[0], units.indexOf(run.units[0]))
        ),
      )}
      {goal}
    </div>
  );

  function render(u: PathUnit, i: number) {
    const c = unitColor(u);
    const list = (withLive: boolean) => (
      <ol className="flex flex-col items-center gap-5 pb-2">
        {u.items.map((x) => {
          const href = lessonHref(x);
          const node = (
            <>
              <LessonNode x={x} color={c} />
              <span className={`mt-2.5 max-w-[11rem] text-center ${x.status === "current" || x.status === "waiting" ? "sr-only" : "block"}`}>
                {x.set && x.status !== "locked" ? <span className="block truncate text-sm font-semibold text-stone-800">{x.set.title}</span> : null}
                {lessonNote(x) ? <span className="block text-xs font-medium text-stone-500">{lessonNote(x)}</span> : null}
              </span>
            </>
          );
          const current = x.status === "current" || x.status === "waiting";
          return (
            <li key={x.key} id={current ? "this-week" : undefined} className="flex w-full flex-col items-center scroll-mt-28">
              <div
                className="flex flex-col items-center"
                style={{
                  transform: `translateX(${OFFSETS[(x.number - 1) % OFFSETS.length]}px)`,
                }}
              >
                {href ? (
                  <Link href={href} className="group flex flex-col items-center hover:[&>span:first-child]:brightness-105" aria-label={`Lesson ${x.number}: ${x.set?.title}`}>
                    {node}
                  </Link>
                ) : (
                  node
                )}
              </div>
              {current ? currentSlot ? <div className="mt-4 w-full max-w-xl">{currentSlot}</div> : <CurrentCard x={x} total={total} color={c} /> : null}
            </li>
          );
        })}
        {withLive ? (
          <li className="w-full">
            <LiveNode u={u} tz={tz} />
          </li>
        ) : null}
      </ol>
    );
    const label = `Unit ${u.position}: ${u.title}`;
    // Units before the one you are in fold away once their lessons are done, so the next lesson stays near the
    // top; a Live still to do stays in view under its unit.
    if (at > 0 && i < at && u.items.length && u.done === u.items.length) {
      // A finished unit is one row; it opens the unit's review.
      const last = [...u.items].reverse().find((x) => x.set)?.set;
      const row = (
        <Link
          key={u.id}
          href={last ? `/review?lesson=${last.code}` : "/review"}
          aria-label={`${label}: review`}
          className={`flex items-center gap-3 rounded-2xl bg-gradient-to-br ${c.banner} px-4 py-2.5 text-white shadow-sm transition hover:brightness-105`}
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/25" aria-label={u.state === "done" ? "Complete" : "Live to do"}>
            {u.state === "done" ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : <Video className="size-3.5" aria-hidden />}
          </span>
          <span className="min-w-0 flex-1 truncate font-semibold">
            <span className="font-normal text-white/80">Unit {u.position} · </span>
            {u.title}
          </span>
          <span className="text-sm font-semibold">
            {u.done}/{u.items.length}
          </span>
          <Layers className="size-4 text-white/80" aria-hidden />
        </Link>
      );
      if (u.state === "done") return row;
      return (
        <div key={u.id} className="space-y-3">
          {row}
          <LiveNode u={u} tz={tz} />
        </div>
      );
    }
    return (
      <section key={u.id} aria-label={label} className="space-y-6">
        <UnitBanner u={u} />
        {list(true)}
      </section>
    );
  }
}

/** Runs of units: finished units before the current one go together (folded), the others one by one. */
function groupFolded(units: PathUnit[], at: number) {
  const runs: { key: string; folded: boolean; units: PathUnit[] }[] = [];
  units.forEach((u, i) => {
    const folded = at > 0 && i < at && u.state === "done";
    const last = runs[runs.length - 1];
    if (folded && last?.folded) last.units.push(u);
    else runs.push({ key: u.id, folded, units: [u] });
  });
  return runs;
}
