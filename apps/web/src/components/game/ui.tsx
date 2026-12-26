/** Game pieces: the buttons, a progress ring, the cucumber. */

import { BrushRing } from "@/components/journey/brush-ring";

const press =
  "inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-[15px] font-extrabold tracking-wide transition duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none select-none";
const cover =
  `${press} bg-[#3f5a3a] text-[#fffaf0] shadow-[0_4px_0_#2a3d27] hover:bg-[#46653f] active:shadow-[0_2px_0_#2a3d27] disabled:bg-[#e2d5b8] disabled:text-[#8a775a] disabled:shadow-none`;
const disabledSoft = "disabled:bg-none disabled:bg-stone-200 disabled:text-stone-400 disabled:shadow-none";
export const btn = {
  // The deep green of the notebook's cover: the main button everywhere, the lessons included.
  green: cover,
  red: `${press} bg-[#c8402a] text-[#fffaf0] shadow-[0_4px_0_#93291a] hover:bg-[#d04a33] active:shadow-[0_2px_0_#93291a]`,
  gold: `${press} bg-[#dca43a] text-[#3a2606] shadow-[0_4px_0_#a87413] hover:bg-[#e3ae49] active:shadow-[0_2px_0_#a87413] ${disabledSoft}`,
  white: `${press} bg-white text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06),0_6px_16px_-8px_rgba(28,25,23,0.18)] ring-1 ring-stone-900/[0.08] hover:bg-stone-50`,
  cover,
  // Indigo, after a wrong answer in a lesson.
  ai: `${press} bg-[#2f4a6b] text-[#fffaf0] shadow-[0_4px_0_#1f3350] hover:bg-[#36547a] active:shadow-[0_2px_0_#1f3350]`,
  ghost: `${press} text-stone-500 hover:translate-y-0 hover:bg-stone-100 hover:text-stone-800`,
};

/** A card that sits on the page like a tile. */
export function Tile({ children, id, className = "" }: { children: React.ReactNode; id?: string; className?: string }) {
  return <section id={id} className={`rounded-3xl border-2 border-stone-200 bg-white p-5 ${className}`}>{children}</section>;
}

/** A ring that fills as `value` approaches `max`: one stroke of the brush round a piece of washi, as on the map's squares. */
export function Ring({ value, max, size = 44, color = "var(--color-xp)", children }: { value: number; max: number; size?: number; color?: string; children?: React.ReactNode }) {
  const ratio = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="4 4 40 40" className="absolute inset-0 size-full" aria-hidden>
        <circle cx="24" cy="24" r="17.8" fill="none" stroke="#e2d5b8" strokeWidth="2.6" />
        {ratio > 0 ? <BrushRing ratio={ratio} color={color} /> : null}
      </svg>
      <span className="relative flex items-center justify-center">{children}</span>
    </span>
  );
}

/** The cucumber: the game's money. */
export function Cucumber({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M5.5 18.5c-2-2-1-6 2.5-9.5s7.5-4.5 9.5-2.5 1 6-2.5 9.5-7.5 4.5-9.5 2.5z" fill="#3cb46e" />
      <path d="M7 17c-1.2-1.2-.4-4 2.2-6.6S14.6 7 15.8 8.2" fill="none" stroke="#9be3b6" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="10" cy="14" r=".9" fill="#1f7a46" />
      <circle cx="13" cy="11" r=".9" fill="#1f7a46" />
      <circle cx="15.5" cy="13" r=".9" fill="#1f7a46" />
      <path d="M17.5 6.5l2-2" stroke="#7a5a2b" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** A thin progress bar. */
export function Bar({ value, max, color = "bg-kappa", className = "h-3" }: { value: number; max: number; color?: string; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <span className={`block overflow-hidden rounded-full bg-stone-200 ${className}`}>
      <span className={`block h-full rounded-full ${color} transition-[width] duration-500`} style={{ width: `${pct}%` }} />
    </span>
  );
}
