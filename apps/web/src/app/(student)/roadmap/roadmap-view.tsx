import { ArrowRight, BookOpen, Bot, Check, Layers, Lock, type LucideIcon, Video } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui";
import { nextMissing, type RoadmapNode, STEP_KEYS, STEP_LABEL, type StepKey } from "@/lib/roadmap";

const STEP_ICON: Record<StepKey, LucideIcon> = { prep: BookOpen, practice: Bot, lesson: Video, review: Layers };

export const fmtDay = (day: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });

/** Where a step of a set is done (prep and review have their own pages; the rest live on the home page). */
function stepHref(node: RoadmapNode, step: StepKey) {
  if (!node.set) return "/home";
  if (step === "prep") return `/sets/${node.set.code}/prep`;
  if (step === "review") return "/review";
  return "/home";
}

function Marker({ node, index }: { node: RoadmapNode; index: number }) {
  const base = "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold";
  if (node.status === "done")
    return (
      <span className={`${base} bg-emerald-500 text-white shadow-sm`}>
        <Check className="size-5" aria-hidden />
      </span>
    );
  if (node.status === "current")
    return (
      <span className={`${base} bg-brand text-white shadow-[0_0_0_6px_rgb(217_72_15/0.15)]`}>{index}</span>
    );
  if (node.status === "partial") return <span className={`${base} bg-amber-100 text-amber-800 ring-2 ring-amber-300`}>{index}</span>;
  return (
    <span className={`${base} border-2 border-dashed border-stone-300 bg-white text-stone-400`}>
      <Lock className="size-4" aria-hidden />
    </span>
  );
}

function StepChips({ node }: { node: RoadmapNode }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {STEP_KEYS.map((k) => {
        const Icon = STEP_ICON[k];
        const on = node.steps[k];
        return (
          <li
            key={k}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
              on ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : node.status === "upcoming" ? "bg-stone-50 text-stone-400 ring-stone-200" : "bg-white text-stone-500 ring-stone-200"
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

/** One week of the path: its marker, the line down to the next stop, and its card. */
function PathItem({ node, n, last }: { node: RoadmapNode; n: number; last: boolean }) {
  const missing = nextMissing(node);
  const card =
    node.status === "current"
      ? "border-brand/40 ring-4 ring-brand/10"
      : node.status === "upcoming"
        ? "border-dashed border-stone-200 bg-stone-50/50 shadow-none"
        : "border-stone-200/80";
  return (
    <li className="relative flex gap-4 pb-5" id={node.status === "current" ? "this-week" : undefined}>
      {!last ? (
        <span
          aria-hidden
          className={`absolute top-10 bottom-0 left-5 w-0.5 -translate-x-1/2 ${node.status === "done" ? "bg-emerald-300" : node.status === "upcoming" ? "bg-[repeating-linear-gradient(to_bottom,#d6d3d1_0_6px,transparent_6px_12px)]" : "bg-stone-200"}`}
        />
      ) : null}
      <Marker node={node} index={n} />
      <div className={`min-w-0 flex-1 rounded-[var(--radius-card)] border bg-white p-4 shadow-[var(--shadow-card)] sm:p-5 ${card}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-stone-500">
              Week of {fmtDay(node.week, { day: "numeric", month: "long" })}
              {node.set ? ` · ${node.set.material_type === "news" ? "News" : "Dialogue"}` : ""}
            </p>
            <h3 className={`mt-0.5 truncate font-semibold ${node.status === "upcoming" ? "text-stone-400" : "text-stone-900"}`}>
              {node.set ? node.set.title : node.status === "upcoming" ? "Next set" : "Set not published"}
            </h3>
          </div>
          {node.status === "done" ? (
            <Badge tone="green">Complete</Badge>
          ) : node.status === "current" ? (
            <Badge tone="brand">This week · {node.doneCount}/4</Badge>
          ) : node.status === "partial" ? (
            <Badge tone="amber">{node.doneCount}/4 done</Badge>
          ) : (
            <Badge>Opens {fmtDay(node.opensOn ?? node.week, { weekday: "short", day: "numeric", month: "short" })}</Badge>
          )}
        </div>
        {node.status !== "upcoming" ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <StepChips node={node} />
            {node.status === "current" ? (
              <Link href="/home" className="inline-flex items-center gap-1 text-sm font-semibold text-brand underline-offset-4 hover:underline">
                Continue <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            ) : node.status === "partial" && missing && (missing === "prep" || missing === "review") ? (
              <Link href={stepHref(node, missing)} className="inline-flex items-center gap-1 text-sm font-semibold text-amber-800 underline-offset-4 hover:underline">
                Catch up: {STEP_LABEL[missing]} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            ) : node.set ? (
              <Link href={`/sets/${node.set.code}/prep`} className="inline-flex items-center gap-1 text-sm font-medium text-stone-500 underline-offset-4 hover:text-stone-800 hover:underline">
                Revisit <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            ) : null}
          </div>
        ) : (
          <p className="mt-2 text-sm text-stone-400">The set comes out on Friday, so you can prepare over the weekend.</p>
        )}
      </div>
    </li>
  );
}

/** The whole path, oldest first, as a vertical timeline; `goal` (a marker and a card) is its last stop.
 * A long run of finished weeks at the start folds away, so the current week stays in view. */
export function RoadmapPath({ nodes, goal }: { nodes: RoadmapNode[]; goal?: React.ReactNode }) {
  let n = 0;
  const numbers = nodes.map((node) => (node.set || node.status !== "upcoming" ? ++n : n));
  const firstOpen = nodes.findIndex((x) => x.status !== "done");
  const fold = Math.max(0, (firstOpen < 0 ? nodes.length : firstOpen) - 2);
  const hidden = fold >= 3 ? fold : 0;
  const item = (node: RoadmapNode, i: number) => (
    <PathItem key={node.week} node={node} n={numbers[i]} last={i === nodes.length - 1 && !goal} />
  );
  return (
    <ol className="relative">
      {hidden ? (
        <li className="relative pb-5 has-[details[open]]:pb-0">
          <details className="group">
            <summary className="relative flex cursor-pointer list-none items-center gap-4 [&::-webkit-details-marker]:hidden">
              <span aria-hidden className="absolute top-10 -bottom-5 left-5 w-0.5 -translate-x-1/2 bg-emerald-300 group-open:hidden" />
              <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700 ring-2 ring-emerald-300">
                {hidden}
              </span>
              <span className="flex-1 rounded-[var(--radius-card)] border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-sm">
                <span className="font-semibold text-emerald-800">{hidden} earlier sets complete</span>
                <span className="text-emerald-700/80">
                  {" "}
                  · {fmtDay(nodes[0].week)} – {fmtDay(nodes[hidden - 1].week)}
                </span>
                <span className="float-right font-medium text-emerald-700 group-open:hidden">Show</span>
                <span className="float-right hidden font-medium text-emerald-700 group-open:inline">Hide</span>
              </span>
            </summary>
            <ol className="relative mt-5">{nodes.slice(0, hidden).map(item)}</ol>
          </details>
        </li>
      ) : null}
      {nodes.slice(hidden).map((node, j) => item(node, j + hidden))}
      {goal ? <li className="relative flex gap-4">{goal}</li> : null}
    </ol>
  );
}

/** A short strip for the home page: the last two sets, this week, and the next one. */
export function RoadmapStrip({ nodes }: { nodes: RoadmapNode[] }) {
  const at = nodes.findIndex((x) => x.status === "current");
  const from = Math.max(0, (at < 0 ? nodes.length : at) - 2);
  const shown = nodes.slice(from, from + 4);
  return (
    <ol className="grid grid-cols-4 gap-2">
      {shown.map((node) => (
        <li key={node.week} className="flex min-w-0 flex-col items-center gap-2 text-center">
          <div className="flex w-full items-center">
            <span className={`h-0.5 flex-1 ${node === shown[0] ? "bg-transparent" : node.status === "upcoming" ? "bg-stone-200" : "bg-emerald-300"}`} />
            <Marker node={node} index={nodes.indexOf(node) + 1} />
            <span className={`h-0.5 flex-1 ${node === shown[shown.length - 1] ? "bg-transparent" : node.status === "done" ? "bg-emerald-300" : "bg-stone-200"}`} />
          </div>
          <div className="min-w-0 px-1">
            <p className="text-[11px] text-stone-500">{fmtDay(node.week)}</p>
            <p className={`truncate text-xs font-medium ${node.status === "upcoming" ? "text-stone-400" : "text-stone-800"}`}>
              {node.set?.title ?? (node.status === "upcoming" ? "Coming soon" : "—")}
            </p>
            <p className="text-[11px] text-stone-400">{node.status === "upcoming" ? "" : `${node.doneCount}/4`}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
