"use client";

import { Check, Flower2, Leaf, Lock, MountainSnow, Snowflake, Waves, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { btn } from "@/components/game/ui";
import { BrushRing } from "./brush-ring";
import { useModal } from "@/components/modal";
import { CHARACTERS } from "@/lib/mascot";
import { BUILT_RANKS, GATES, isBuiltRank, REGIONS, regionStates, SUMMIT, TOWNS, type BuiltRank, type JourneyRegion, type JourneyTown, type RegionState } from "@/lib/journey";

/**
 * The region at a glance: its eight towns along the road (N5: by the river; N4: along the summer coast), done,
 * current or still ahead, and the gate at the end. A light 2D drawing (the towns themselves are 3D). Tapping a town
 * you have reached opens it. "Journey" turns it into the whole journey: the five regions up to the gate home on the
 * mountain's top; tapping a built region there shows its towns.
 */
export function RegionOverview({
  rank,
  walking,
  walkingAt,
  openRanks,
  current,
  nextOpen,
  openAll = false,
  linkBase = "/home?town=",
  passed = [],
  progress = 0,
  startOn = "region",
  isNew = () => true,
  onClose,
}: {
  /** whether the student has never been in the town of this map: the trip there plays */
  isNew?: (map: string) => boolean;
  /** which view to open on: the region's towns, or the whole journey */
  startOn?: "region" | "journey";
  /** the ranks whose gate the student has passed */
  passed?: readonly string[];
  /** how much of the town you are in is done (0 to 1): how far the brush has gone round its mark */
  progress?: number;
  /** the number of the town you are in */
  current: number;
  /** whether its way out is open (all its places done), so the next town can be visited */
  nextOpen: boolean;
  /** every built town can be visited (the trial) */
  openAll?: boolean;
  /** where a town's map is: this and its map's name */
  linkBase?: string;
  /** the region of the town shown on the 3D map */
  rank: BuiltRank;
  /** the region the student walks now (its towns are reached in order; the ones below are all open) */
  walking: BuiltRank;
  /** the town reached in the region walked, when the town shown is not there */
  walkingAt?: number;
  /** the built regions with lessons in: the journey's view opens their towns */
  openRanks: readonly string[];
  onClose: () => void;
}) {
  const [view, setView] = useState<"region" | "journey">(startOn);
  const [shown, setShown] = useState<BuiltRank>(rank);
  const towns = TOWNS[shown];
  const gate = GATES[shown];
  const info = REGIONS.find((r) => r.rank === shown)!;
  const states = regionStates(passed, walking);
  // The region the student has reached on the journey: past a gate, the next one may not be built yet.
  const ahead = REGIONS[states.indexOf("current")];
  const behind = BUILT_RANKS.indexOf(shown) < BUILT_RANKS.indexOf(walking);
  // the town reached in this region: the one shown, or in the region walked, the furthest reached
  const at = shown === walking ? (rank === walking ? current : (walkingAt ?? 1)) : shown === rank ? current : 0;
  const stateOf = (t: JourneyTown) => {
    if (shown === rank && t.number === current) return "current";
    if (behind) return passed.includes(shown) ? "done" : "open";
    if (shown === walking) {
      if (t.number < at) return "done";
      if (t.number === at || (t.number === at + 1 && nextOpen && shown === rank && current === at)) return "open";
    }
    return openAll ? "open" : "locked";
  };
  const points: [number, number][] = [...towns.map((t) => t.at), gate.at];
  const reached = behind ? towns.length : Math.max(0, towns.findIndex((t) => t.number === at));
  // On a narrow screen the drawing scrolls sideways: start with the current town in the middle.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    const here = view === "journey" ? REGIONS[Math.max(0, states.indexOf("current"))] : towns.find((t) => t.number === (at || 1));
    if (el && here) el.scrollLeft = (here.at[0] / 1000) * el.scrollWidth - el.clientWidth / 2;
  }, [at, towns, view, states]);
  const openRegion = (r: string) => {
    if (!isBuiltRank(r)) return;
    setShown(r);
    setView("region");
  };
  const box = useModal<HTMLDivElement>(true, onClose);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-3 backdrop-blur-[2px]" onClick={onClose}>
      <div
        ref={box}
        role="dialog"
        aria-modal
        tabIndex={-1}
        aria-label={view === "journey" ? "The journey" : `${shown.toUpperCase()} map`}
        className="relative w-full max-w-4xl overflow-hidden outline-none rounded-3xl border-4 border-white bg-[#f4ecdb] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <div>
            <p className={`text-xs font-extrabold tracking-wider uppercase ${view === "region" && shown === "n4" ? "text-[#2f8fc4]" : "text-[#b83b66]"}`}>{view === "journey" ? "N5 to N1" : `${shown.toUpperCase()} · ${info.season}`}</p>
            <h2 className="text-xl font-black">{view === "journey" ? "The Journey" : info.name}</h2>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-full bg-stone-200/70 p-1 text-sm font-extrabold" role="tablist">
              {(["region", "journey"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={`rounded-full px-3 py-1 ${view === v ? "bg-white text-stone-800 shadow-sm" : "text-stone-500"}`}
                >
                  {v === "region" ? shown.toUpperCase() : "Journey"}
                </button>
              ))}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-xl p-2 text-stone-500 hover:bg-stone-200/60">
              <X className="size-5" strokeWidth={3} aria-hidden />
            </button>
          </div>
        </div>
        <div ref={scroller} className="overflow-x-auto">
        {view === "journey" ? (
          <JourneyDrawing states={states} progress={((rank === walking ? current : (walkingAt ?? 1)) - 1 + (rank === walking ? progress : 0)) / TOWNS[walking].length} canOpen={(r) => openRanks.includes(r) || (openAll && isBuiltRank(r))} onRegion={openRegion} />
        ) : (
        <div className="relative min-w-[760px]">
        <svg viewBox="0 0 1000 560" className="block w-full" role="img" aria-label={`The towns of ${shown.toUpperCase()} along the road`}>
          {shown === "n4" ? <CoastScenery /> : <RiverScenery />}
          {/* the road: walked so far in full, the rest dashed */}
          <path d={curve(points)} fill="none" stroke="#c9a76a" strokeWidth="9" strokeLinecap="round" strokeDasharray="2 16" />
          <path d={curve(points.slice(0, Math.max(1, reached) + 1))} fill="none" stroke="#c9a76a" strokeWidth="9" strokeLinecap="round" />
          {/* the gate */}
          <g transform={`translate(${gate.at[0]} ${gate.at[1]})`}>
            <rect x="-22" y="-24" width="44" height="6" rx="2" fill="#d9381e" />
            <rect x="-17" y="-16" width="34" height="4" fill="#d9381e" />
            <rect x="-15" y="-24" width="5" height="34" fill="#d9381e" />
            <rect x="10" y="-24" width="5" height="34" fill="#d9381e" />
            <text y="30" textAnchor="middle" className="fill-stone-700 text-[15px] font-black">{gate.name}</text>
            {gate.built ? null : (
              <text y="46" textAnchor="middle" className="fill-stone-500 text-[11px] font-extrabold uppercase">Coming soon</text>
            )}
          </g>
        </svg>
        {/* the towns, as HTML over the drawing (so they can be links) */}
        <ul className="pointer-events-none absolute inset-0">
          {towns.map((t) => {
            const state = stateOf(t);
            const can = (state === "done" || state === "current" || state === "open") && t.map;
            const body = (
              <>
                <Mark state={state} ratio={state === "current" ? progress : 0}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small still of the town's host */}
                  <img src={CHARACTERS[t.host].still} alt="" className={`h-9 w-11 object-contain ${state === "locked" ? "opacity-50 grayscale" : ""}`} />
                </Mark>
                <span className={`mt-1 rounded-xl px-2 py-0.5 text-center text-xs font-black whitespace-nowrap shadow-sm sm:text-sm ${state === "locked" ? "bg-white/70 text-stone-400" : "bg-white text-stone-800"}`}>
                  {t.number}. {t.name}
                </span>
                {!t.map && state !== "locked" ? <span className="text-[10px] font-extrabold text-stone-500 uppercase">Coming soon</span> : null}
                {state === "current" ? <span className="text-[10px] font-extrabold text-amber-700 uppercase">You are here</span> : null}
              </>
            );
            const style = { left: `${(t.at[0] / 1000) * 100}%`, top: `${(t.at[1] / 560) * 100}%` };
            return (
              <li key={t.number} className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2" style={style}>
                {can ? (
                  <Link
                    href={`${linkBase}${t.map}${state === "open" && shown === rank && t.number === current + 1 && isNew(t.map!) ? "&arrive=1" : ""}`}
                    className="flex flex-col items-center"
                    aria-label={t.name}
                  >
                    {body}
                  </Link>
                ) : (
                  <span className="flex flex-col items-center" aria-label={`${t.name}${state === "locked" ? " (locked)" : ""}`}>
                    {body}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        </div>
        )}
        </div>
        {view === "journey" && ahead && ahead.rank !== "n5" && !openRanks.includes(ahead.rank) ? (
          <div className="flex flex-col items-center gap-3 border-t-2 border-white/80 bg-white/70 px-5 py-4 text-center sm:flex-row sm:text-left">
            <div className="flex-1">
              <p className="text-xs font-extrabold tracking-wider text-[#2f8fc4] uppercase">
                {ahead.rank.toUpperCase()} · {ahead.name} · Coming soon
              </p>
              <p className="font-bold text-stone-600">The {ahead.season.toLowerCase()} land is still being built. Until then, keep your {walking.toUpperCase()} words and talks fresh.</p>
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <Link href="/practice/review" className={`${btn.green} flex-1 sm:flex-none`}>
                Memory review
              </Link>
              <Link href="/practice" className={`${btn.ghost} flex-1 sm:flex-none`}>
                Calls
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * A town or a region on the drawing, as the squares of the 3D map are (筆の丸): a round piece of washi with the brush's
 * stroke round it. All the way round and green when done, vermilion and larger where you are, a thin line before that.
 */
function Mark({ state, ratio, color = "#c8452f", children }: { state: "done" | "current" | "open" | "locked"; ratio: number; color?: string; children: React.ReactNode }) {
  const line = state === "locked" ? "#cbb994" : state === "open" ? "#eeb3a4" : "#e6dac0";
  return (
    <span className={`relative flex items-center justify-center rounded-full bg-[#fffaf0] shadow-md ${state === "current" ? "size-[4.5rem]" : "size-16"}`}>
      <svg viewBox="0 0 48 48" className="absolute inset-0 size-full" aria-hidden>
        {state === "done" ? null : <circle cx="24" cy="24" r="17.8" transform="translate(-3.6 -3.6) scale(1.15)" fill="none" stroke={line} strokeWidth={state === "locked" ? 1.6 : 2.4} />}
        {state === "done" || state === "current" ? (
          <g transform="translate(-3.6 -3.6) scale(1.15)">
            <BrushRing ratio={state === "done" ? 1 : ratio} color={state === "done" ? "#3f5a3a" : color} />
          </g>
        ) : null}
      </svg>
      <span className="relative">{children}</span>
      {state === "done" ? (
        <span className="absolute -right-0.5 -bottom-0.5 rounded-full bg-[#3f5a3a] p-0.5 text-[#fffaf0]">
          <Check className="size-3.5" strokeWidth={4} aria-hidden />
        </span>
      ) : state === "locked" ? (
        <span className="absolute -right-0.5 -bottom-0.5 rounded-full bg-stone-400 p-0.5 text-white">
          <Lock className="size-3" strokeWidth={3.5} aria-hidden />
        </span>
      ) : null}
    </span>
  );
}

const SEASON: Record<JourneyRegion["rank"], { icon: LucideIcon; ink: string }> = {
  n5: { icon: Flower2, ink: "#e85d8a" },
  n4: { icon: Waves, ink: "#2f8fc4" },
  n3: { icon: Leaf, ink: "#d9722b" },
  n2: { icon: Snowflake, ink: "#5b8db3" },
  n1: { icon: MountainSnow, ink: "#d9381e" },
};

/**
 * The whole journey (docs/世界観.md, 2 節): from the spring river by the sea of summer, through the autumn capital
 * and the snow country, up the tengu's mountain to the gate home on its top. Each region is done (its gate passed),
 * the one you are in, or still ahead. Tapping a region whose towns are open shows them.
 */
function JourneyDrawing({ states, progress, canOpen, onRegion }: { states: RegionState[]; /** how much of the region you are in is behind you (0 to 1) */ progress: number; canOpen: (rank: string) => boolean; onRegion: (rank: string) => void }) {
  const points: [number, number][] = [...REGIONS.map((r) => r.at), SUMMIT.at];
  const here = Math.max(0, states.indexOf("current"));
  return (
    <div className="relative min-w-[760px]">
      <svg viewBox="0 0 1000 560" className="block w-full" role="img" aria-label="The five regions, from the river to the mountain's top">
        <defs>
          <linearGradient id="jr-sky" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#e3eed2" />
            <stop offset="0.35" stopColor="#d7ecf2" />
            <stop offset="0.6" stopColor="#f4e2c8" />
            <stop offset="0.85" stopColor="#eef3f8" />
            <stop offset="1" stopColor="#f6f2ea" />
          </linearGradient>
        </defs>
        <rect width="1000" height="560" fill="url(#jr-sky)" />
        {/* spring: the river and cherry trees */}
        <path d="M0 520 C 80 480, 160 520, 260 500" fill="none" stroke="#8fc7dc" strokeWidth="18" strokeLinecap="round" />
        {[[60, 420], [200, 520], [240, 420]].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="13" fill="#f2b8cb" />
            <circle cx={x + 10} cy={y + 5} r="9" fill="#eda3bb" />
          </g>
        ))}
        {/* summer: the sea, a sail and a lighthouse */}
        <path d="M280 560 C 330 470, 430 470, 520 520 L 560 560 Z" fill="#9fd3e6" />
        <path d="M330 520 l 18 -34 l 0 34 Z" fill="#ffffff" stroke="#c8d6de" />
        <rect x="470" y="452" width="10" height="34" fill="#ffffff" stroke="#c8d6de" />
        <rect x="468" y="446" width="14" height="8" fill="#d9381e" />
        {/* autumn: maples and a pagoda */}
        {[[560, 420], [720, 410], [775, 350]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="14" fill={i % 2 ? "#e39a4a" : "#d9722b"} />
        ))}
        <g fill="#8b5a3c">
          <rect x="707" y="250" width="6" height="44" />
          <path d="M688 262 h44 l-9 -9 h-26 Z M692 276 h36 l-8 -8 h-20 Z M695 290 h30 l-7 -7 h-16 Z" />
        </g>
        {/* winter: snowy hills */}
        <path d="M330 260 C 380 180, 470 170, 540 250 Z" fill="#f4f7fb" stroke="#d6e1ec" />
        <path d="M430 250 C 480 200, 540 200, 590 250 Z" fill="#eaf0f7" stroke="#d6e1ec" />
        {/* the tengu's mountain and the gate home */}
        <path d="M600 240 L 880 40 L 1000 200 L 1000 260 Z" fill="#9bb7a0" />
        <path d="M840 70 L 880 40 L 915 75 L 896 70 L 880 82 L 862 70 Z" fill="#f7f8fb" />
        {/* the road: walked so far in full, the rest dashed */}
        <path d={curve(points)} fill="none" stroke="#c9a76a" strokeWidth="9" strokeLinecap="round" strokeDasharray="2 16" />
        <path d={curve(points.slice(0, here + 1))} fill="none" stroke="#c9a76a" strokeWidth="9" strokeLinecap="round" />
        <g transform={`translate(${SUMMIT.at[0]} ${SUMMIT.at[1]})`}>
          <rect x="-26" y="-28" width="52" height="7" rx="2" fill="#d9381e" />
          <rect x="-20" y="-18" width="40" height="5" fill="#d9381e" />
          <rect x="-17" y="-28" width="6" height="40" fill="#d9381e" />
          <rect x="11" y="-28" width="6" height="40" fill="#d9381e" />
          <text y="32" textAnchor="middle" className="fill-stone-700 text-[15px] font-black">{SUMMIT.name}</text>
        </g>
      </svg>
      <ul className="pointer-events-none absolute inset-0">
        {REGIONS.map((r, i) => {
          const state = states[i];
          const { icon: Icon, ink } = SEASON[r.rank];
          const built = canOpen(r.rank);
          const body = (
            <>
              <Mark state={state} ratio={state === "current" ? progress : 0} color={state === "current" ? ink : undefined}>
                <Icon className={`size-6 ${state === "locked" ? "text-stone-400" : ""}`} style={state === "locked" ? undefined : { color: ink }} strokeWidth={2.5} aria-hidden />
              </Mark>
              <span className={`mt-1 rounded-xl px-2 py-0.5 text-center text-xs font-black whitespace-nowrap shadow-sm sm:text-sm ${state === "locked" ? "bg-white/70 text-stone-400" : "bg-white text-stone-800"}`}>
                {r.rank.toUpperCase()} · {r.name}
              </span>
              <span className="text-[10px] font-extrabold text-stone-500 uppercase">
                {state === "current" && built ? "You are here" : !built && state !== "locked" ? "Coming soon" : r.season}
              </span>
            </>
          );
          const style = { left: `${(r.at[0] / 1000) * 100}%`, top: `${(r.at[1] / 560) * 100}%` };
          return (
            <li key={r.rank} className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2" style={style}>
              {built ? (
                <button type="button" onClick={() => onRegion(r.rank)} className="flex flex-col items-center" aria-label={`${r.name}: its towns`}>
                  {body}
                </button>
              ) : (
                <span className="flex flex-col items-center" aria-label={`${r.name}${state === "locked" ? " (locked)" : ""}`}>
                  {body}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** N5's ground: hills, the river from the mountains past the ferry, cherry trees, fields and pines. */
function RiverScenery() {
  return (
    <>
            <defs>
              <linearGradient id="ov-ground" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#e3eed2" />
                <stop offset="1" stopColor="#d3e5bd" />
              </linearGradient>
              <linearGradient id="ov-water" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#8fc7dc" />
                <stop offset="1" stopColor="#77b3cf" />
              </linearGradient>
            </defs>
            <rect width="1000" height="560" fill="url(#ov-ground)" />
            {/* hills and the mountains towards the gate */}
            <g opacity="0.9">
              <ellipse cx="80" cy="120" rx="160" ry="90" fill="#c3dba6" />
              <ellipse cx="300" cy="90" rx="190" ry="70" fill="#bcd69d" />
              <ellipse cx="560" cy="130" rx="170" ry="80" fill="#c3dba6" />
              <ellipse cx="420" cy="560" rx="260" ry="60" fill="#c8deae" />
              <path d="M700 230 L800 60 L900 230 Z" fill="#9bb7a0" />
              <path d="M800 230 L905 20 L1010 230 Z" fill="#8aa794" />
              <path d="M875 70 L905 20 L935 70 L918 62 L905 74 L890 62 Z" fill="#f7f8fb" />
              <path d="M770 110 L800 60 L830 110 L814 104 L800 114 L786 104 Z" fill="#f7f8fb" />
            </g>
            {/* the river, from the mountains down past the ferry and away */}
            <path
              d="M20 230 C 120 260, 160 360, 260 400 S 360 470, 420 460 S 560 520, 660 500 S 860 470, 1000 520"
              fill="none"
              stroke="url(#ov-water)"
              strokeWidth="22"
              strokeLinecap="round"
            />
            {/* cherry trees, fields, pines */}
            <g>
              {[[170, 470], [330, 270], [455, 360], [585, 470], [700, 330], [820, 420], [215, 220], [690, 180]].map(([x, y], i) => (
                <g key={i}>
                  <circle cx={x} cy={y} r="11" fill="#f2b8cb" />
                  <circle cx={x + 9} cy={y + 4} r="8" fill="#eda3bb" />
                </g>
              ))}
              {[[600, 330], [622, 330], [600, 350], [622, 350]].map(([x, y], i) => (
                <rect key={i} x={x} y={y} width="18" height="16" rx="2" fill="#a9cf8e" stroke="#93b878" />
              ))}
              {[[930, 280], [950, 300], [820, 140], [960, 230], [520, 200]].map(([x, y], i) => (
                <path key={i} d={`M${x} ${y - 18} L${x + 10} ${y} L${x - 10} ${y} Z`} fill="#5f8f5f" />
              ))}
            </g>
    </>
  );
}

/** N4's ground (docs/世界観.md, 4.5 節): the summer coast. The sea along the bottom with the island, sandy beaches, the
 * harbor's piers, the cape's lighthouse, pines on the hills, and the pass up to the gate. */
function CoastScenery() {
  return (
    <>
      <defs>
        <linearGradient id="co-land" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6efcf" />
          <stop offset="1" stopColor="#d8e8b8" />
        </linearGradient>
        <linearGradient id="co-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd0e6" />
          <stop offset="1" stopColor="#5fb3d6" />
        </linearGradient>
      </defs>
      <rect width="1000" height="560" fill="url(#co-land)" />
      {/* the hills and the pass towards the gate */}
      <g opacity="0.9">
        <ellipse cx="240" cy="110" rx="210" ry="80" fill="#c7dca5" />
        <ellipse cx="520" cy="150" rx="180" ry="70" fill="#bfd79c" />
        <path d="M700 240 L810 80 L920 240 Z" fill="#9bb7a0" />
        <path d="M820 240 L930 30 L1040 240 Z" fill="#8aa794" />
      </g>
      {/* the sea: a bay at the harbor, the beaches, the cape, and the island out at sea */}
      <path
        d="M0 330 C 40 340, 70 380, 120 390 C 170 400, 200 470, 280 480 C 350 490, 400 450, 440 470 C 480 490, 520 520, 600 530 C 700 540, 760 470, 860 480 C 920 486, 960 470, 1000 460 L 1000 560 L 0 560 Z"
        fill="url(#co-sea)"
      />
      <path
        d="M0 330 C 40 340, 70 380, 120 390 C 170 400, 200 470, 280 480 C 350 490, 400 450, 440 470 C 480 490, 520 520, 600 530 C 700 540, 760 470, 860 480 C 920 486, 960 470, 1000 460"
        fill="none"
        stroke="#f4e3b5"
        strokeWidth="10"
        strokeLinecap="round"
      />
      {/* the island */}
      <ellipse cx="610" cy="500" rx="62" ry="26" fill="#f4e3b5" />
      <ellipse cx="610" cy="494" rx="48" ry="18" fill="#bfd79c" />
      {[[586, 490], [628, 488]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="6" fill="#f0973a" />
      ))}
      {/* the harbor's piers and a boat */}
      <rect x="40" y="352" width="44" height="7" rx="2" fill="#b98c5e" />
      <rect x="60" y="372" width="40" height="7" rx="2" fill="#b98c5e" />
      <path d="M30 430 h40 l-8 12 h-24 Z" fill="#ffffff" stroke="#c8d6de" />
      <path d="M50 430 v-26 l16 24 Z" fill="#f7f8fb" stroke="#c8d6de" />
      {/* the cape's lighthouse */}
      <rect x="503" y="438" width="10" height="30" fill="#ffffff" stroke="#c8d6de" />
      <rect x="501" y="432" width="14" height="8" fill="#d9381e" />
      {/* waves */}
      {[[150, 520], [330, 530], [760, 520], [900, 520], [460, 545]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y} q 8 -7 16 0 q 8 7 16 0`} fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      ))}
      {/* pines and summer fields */}
      <g>
        {[[200, 360], [300, 380], [420, 360], [560, 410], [740, 420], [940, 360], [560, 250], [760, 190], [960, 260]].map(([x, y], i) => (
          <path key={i} d={`M${x} ${y - 18} L${x + 10} ${y} L${x - 10} ${y} Z`} fill="#5f8f5f" />
        ))}
        {[[420, 240], [440, 240], [420, 258], [440, 258]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="18" height="16" rx="2" fill="#a9cf8e" stroke="#93b878" />
        ))}
      </g>
    </>
  );
}

/** A smooth path through the points (Catmull-Rom as cubic Béziers). */
function curve(p: [number, number][]) {
  if (p.length < 2) return "";
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)];
    const b = p[i];
    const c = p[i + 1];
    const e = p[Math.min(p.length - 1, i + 2)];
    d += ` C ${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6}, ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6}, ${c[0]} ${c[1]}`;
  }
  return d;
}
