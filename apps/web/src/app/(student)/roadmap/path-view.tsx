import { ArrowRight, BookOpen, Bot, Check, Layers, Lock, type LucideIcon, Star, Video } from "lucide-react";
import Link from "next/link";
import { addDays, type PathLesson, type PathUnit, STEP_KEYS, STEP_LABEL, type StepKey } from "@/lib/path";

const STEP_ICON: Record<StepKey, LucideIcon> = { prep: BookOpen, practice: Bot, lesson: Video, review: Layers };

export const fmtDay = (day: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });

/** Each unit gets its own colour, as in a game map. Literal class names, so Tailwind keeps them. */
const COLORS = [
  { banner: "from-brand to-orange-500", node: "bg-brand", edge: "shadow-[0_6px_0_#9a3412]", text: "text-brand-strong", ring: "ring-brand/25" },
  { banner: "from-emerald-500 to-teal-500", node: "bg-emerald-500", edge: "shadow-[0_6px_0_#047857]", text: "text-emerald-700", ring: "ring-emerald-500/25" },
  { banner: "from-sky-500 to-indigo-500", node: "bg-sky-500", edge: "shadow-[0_6px_0_#0369a1]", text: "text-sky-700", ring: "ring-sky-500/25" },
  { banner: "from-violet-500 to-fuchsia-500", node: "bg-violet-500", edge: "shadow-[0_6px_0_#6d28d9]", text: "text-violet-700", ring: "ring-violet-500/25" },
  { banner: "from-amber-500 to-orange-400", node: "bg-amber-500", edge: "shadow-[0_6px_0_#b45309]", text: "text-amber-700", ring: "ring-amber-500/25" },
  { banner: "from-rose-500 to-pink-500", node: "bg-rose-500", edge: "shadow-[0_6px_0_#be123c]", text: "text-rose-700", ring: "ring-rose-500/25" },
] as const;
const EXTRA = { banner: "from-stone-500 to-stone-600", node: "bg-stone-500", edge: "shadow-[0_6px_0_#44403c]", text: "text-stone-700", ring: "ring-stone-500/25" };
export const unitColor = (u: Pick<PathUnit, "index" | "extra">) => (u.extra ? EXTRA : COLORS[u.index % COLORS.length]);

/** The path winds left and right, one lesson after another. */
const OFFSETS = [0, 56, 84, 56, 0, -56, -84, -56];

function lessonHref(x: PathLesson) {
  if (!x.set) return null;
  if (x.status === "current") return "/home";
  if (x.status === "done" || x.status === "open" || x.status === "before") return `/sets/${x.set.code}/prep`;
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
    case "before":
      cls = "bg-white text-stone-400 border-2 border-dashed border-stone-300";
      inner = <span className={`font-bold ${num}`}>{x.number}</span>;
      break;
    default:
      cls = "bg-stone-200 text-stone-400 shadow-[0_6px_0_#d6d3d1]";
      inner = <Lock className={size === "lg" ? "size-6" : "size-4"} aria-hidden />;
  }
  return <span className={`flex ${box} items-center justify-center rounded-full transition ${cls}`}>{inner}</span>;
}

function lessonNote(x: PathLesson) {
  switch (x.status) {
    case "done":
      return "Complete";
    case "current":
      return `This week · ${x.doneCount}/4`;
    case "open":
      return `Catch up · ${x.doneCount}/4`;
    case "before":
      return "Before you joined · optional";
    case "soon":
      return x.week ? `Opens ${fmtDay(addDays(x.week, -3), { weekday: "short", day: "numeric", month: "short" })}` : "Coming soon";
    default:
      return "Coming later";
  }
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
      <p className={`text-[11px] font-semibold uppercase tracking-wider ${color.text}`}>
        This week · Lesson {x.number} of {total}
      </p>
      <p className="mt-1 font-semibold text-stone-900">{x.set?.title}</p>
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
    <div className={`sticky top-[4.25rem] z-20 rounded-2xl bg-gradient-to-br ${c.banner} p-4 text-white shadow-[var(--shadow-lift)] sm:p-5 lg:top-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
            {u.extra ? "Extra" : `Unit ${u.position}`} · {u.lessons} lessons
          </p>
          <h3 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">{u.title}</h3>
          <p className="mt-1 text-sm text-white/90">
            {u.extra ? u.goal : <><span className="font-semibold">You will:</span> {u.goal}</>}
          </p>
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
            <span className="inline-flex items-center gap-1 rounded-full bg-white/25 px-2.5 py-1 text-xs font-semibold">
              <Check className="size-3.5" aria-hidden /> Complete
            </span>
          ) : u.state === "current" ? (
            <span className={`inline-flex rounded-full bg-white px-2.5 py-1 text-xs font-semibold ${c.text}`}>You are here</span>
          ) : null}
          <p className="mt-2 text-sm font-semibold">
            {u.done}/{u.items.length}
          </p>
        </div>
      </div>
    </div>
  );
}

/** The whole rank as a winding path of lessons, unit by unit; `goal` is the stop after the last unit. */
export function LessonPath({ units, goal }: { units: PathUnit[]; goal?: React.ReactNode }) {
  const total = units.reduce((a, u) => a + u.items.length, 0);
  return (
    <div className="space-y-8">
      {units.map((u) => {
        const c = unitColor(u);
        return (
          <section key={u.id} aria-label={`${u.extra ? "Extra sets" : `Unit ${u.position}`}: ${u.title}`} className="space-y-6">
            <UnitBanner u={u} />
            <ol className="flex flex-col items-center gap-5 pb-2">
              {u.items.map((x) => {
                const href = lessonHref(x);
                const node = (
                  <>
                    <LessonNode x={x} color={c} />
                    <span className={`mt-2.5 max-w-[11rem] text-center ${x.status === "current" ? "sr-only" : "block"}`}>
                      <span className={`block truncate text-sm font-semibold ${x.set && x.status !== "locked" ? "text-stone-800" : "text-stone-400"}`}>
                        {x.set?.title ?? `Lesson ${x.number}`}
                      </span>
                      <span className="block text-xs text-stone-500">{lessonNote(x)}</span>
                    </span>
                  </>
                );
                return (
                  <li
                    key={x.key}
                    id={x.status === "current" ? "this-week" : undefined}
                    className="flex flex-col items-center"
                    style={{ transform: `translateX(${OFFSETS[(x.number - 1) % OFFSETS.length]}px)` }}
                  >
                    {href ? (
                      <Link href={href} className="group flex flex-col items-center hover:[&>span:first-child]:brightness-105" aria-label={`Lesson ${x.number}: ${x.set?.title}`}>
                        {node}
                      </Link>
                    ) : (
                      <div className="flex flex-col items-center">{node}</div>
                    )}
                    {x.status === "current" ? <CurrentCard x={x} total={total} color={c} /> : null}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
      {goal}
    </div>
  );
}

/** For the home page: the unit you are in, its goal and its lessons in a row. */
export function UnitStrip({ unit, total }: { unit: PathUnit; total: number }) {
  const c = unitColor(unit);
  const cur = unit.items.find((x) => x.status === "current");
  return (
    <div className="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="min-w-0">
        <p className={`text-xs font-semibold uppercase tracking-wider ${c.text}`}>
          {unit.extra ? "Extra" : `Unit ${unit.position}`} · {unit.done} of {unit.items.length} done
        </p>
        <p className="mt-0.5 text-lg font-bold tracking-tight text-stone-900">{unit.title}</p>
        <p className="mt-0.5 text-sm text-stone-500">
          {unit.extra ? unit.goal : <>You will: {unit.goal}</>}
        </p>
        {cur ? (
          <p className="mt-2 text-xs text-stone-500">
            This week: lesson {cur.number} of {total}
          </p>
        ) : null}
      </div>
      <ol className="flex items-center gap-2" aria-label="Lessons in this unit">
        {unit.items.map((x, i) => (
          <li key={x.key} className="flex items-center gap-2" title={x.set?.title ?? `Lesson ${x.number}`}>
            {i ? <span className={`h-1 w-4 rounded-full ${x.status === "locked" || x.status === "soon" ? "bg-stone-200" : "bg-emerald-300"}`} /> : null}
            <LessonNode x={x} color={c} size="sm" />
          </li>
        ))}
      </ol>
    </div>
  );
}
