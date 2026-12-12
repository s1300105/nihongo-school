"use client";

import { Check, Lock, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { CHARACTERS } from "@/lib/mascot";
import { N5_GATE, N5_TOWNS, type JourneyTown } from "@/lib/journey";

/**
 * The region at a glance: its eight towns along the road by the river, done, current or still ahead, and the
 * gate at the end. A light 2D drawing (the towns themselves are 3D). Tapping a town you have reached opens it.
 */
export function RegionOverview({
  current,
  nextOpen,
  openAll = false,
  linkBase = "/journey?map=",
  onClose,
}: {
  /** the number of the town you are in */
  current: number;
  /** whether its way out is open (all its places done), so the next town can be visited */
  nextOpen: boolean;
  /** every built town can be visited (the trial) */
  openAll?: boolean;
  /** where a town's map is: this and its map's name */
  linkBase?: string;
  onClose: () => void;
}) {
  const towns = N5_TOWNS;
  const stateOf = (t: JourneyTown) =>
    t.number < current ? "done" : t.number === current ? "current" : (t.number === current + 1 && nextOpen) || openAll ? "open" : "locked";
  const points: [number, number][] = [...towns.map((t) => t.at), N5_GATE.at];
  const reached = towns.findIndex((t) => t.number === current);
  // On a narrow screen the drawing scrolls sideways: start with the current town in the middle.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    const here = towns.find((t) => t.number === current);
    if (el && here) el.scrollLeft = (here.at[0] / 1000) * el.scrollWidth - el.clientWidth / 2;
  }, [current, towns]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-3 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-label="N5 map"
        className="relative w-full max-w-4xl overflow-hidden rounded-3xl border-4 border-white bg-[#f3efe0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <div>
            <p className="text-xs font-extrabold tracking-wider text-[#b83b66] uppercase">N5 · Spring</p>
            <h2 className="text-xl font-black">By the River</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-xl p-2 text-stone-500 hover:bg-stone-200/60">
            <X className="size-5" strokeWidth={3} />
          </button>
        </div>
        <div ref={scroller} className="overflow-x-auto">
        <div className="relative min-w-[760px]">
        <svg viewBox="0 0 1000 560" className="block w-full" role="img" aria-label="The towns of N5 along the road">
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
          {/* the road: walked so far in full, the rest dashed */}
          <path d={curve(points)} fill="none" stroke="#c9a76a" strokeWidth="9" strokeLinecap="round" strokeDasharray="2 16" />
          <path d={curve(points.slice(0, Math.max(1, reached) + 1))} fill="none" stroke="#c9a76a" strokeWidth="9" strokeLinecap="round" />
          {/* the gate */}
          <g transform={`translate(${N5_GATE.at[0]} ${N5_GATE.at[1]})`}>
            <rect x="-22" y="-24" width="44" height="6" rx="2" fill="#d9381e" />
            <rect x="-17" y="-16" width="34" height="4" fill="#d9381e" />
            <rect x="-15" y="-24" width="5" height="34" fill="#d9381e" />
            <rect x="10" y="-24" width="5" height="34" fill="#d9381e" />
            <text y="30" textAnchor="middle" className="fill-stone-700 text-[15px] font-black">{N5_GATE.name}</text>
          </g>
        </svg>
        {/* the towns, as HTML over the drawing (so they can be links) */}
        <ul className="pointer-events-none absolute inset-0">
          {towns.map((t) => {
            const state = stateOf(t);
            const can = (state === "done" || state === "current" || state === "open") && t.map;
            const body = (
              <>
                <span
                  className={`relative flex size-14 items-center justify-center rounded-full border-4 bg-white shadow-md ${
                    state === "current" ? "border-xp ring-4 ring-xp/40" : state === "done" ? "border-kappa" : state === "open" ? "border-[#e85d8a]" : "border-stone-300"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small still of the town's host */}
                  <img src={CHARACTERS[t.host].still} alt="" className={`h-10 w-12 object-contain ${state === "locked" ? "opacity-50 grayscale" : ""}`} />
                  {state === "done" ? (
                    <span className="absolute -right-1 -bottom-1 rounded-full bg-kappa p-0.5 text-white">
                      <Check className="size-3.5" strokeWidth={4} />
                    </span>
                  ) : state === "locked" ? (
                    <span className="absolute -right-1 -bottom-1 rounded-full bg-stone-400 p-0.5 text-white">
                      <Lock className="size-3" strokeWidth={3.5} />
                    </span>
                  ) : null}
                </span>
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
                    href={`${linkBase}${t.map}${state === "open" ? `${linkBase.startsWith("/journey") ? "&done=0" : ""}&arrive=1` : ""}`}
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
        </div>
      </div>
    </div>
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
