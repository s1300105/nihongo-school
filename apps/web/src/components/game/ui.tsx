/** Game pieces: soft gradient buttons, a progress ring, the cucumber. */

const press =
  "inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-[15px] font-extrabold tracking-wide transition duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none select-none";
const disabledSoft = "disabled:bg-none disabled:bg-stone-200 disabled:text-stone-400 disabled:shadow-none";
export const btn = {
  green: `${press} bg-gradient-to-b from-[#2bbf76] to-[#1b9a5b] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_20px_-8px_rgba(27,154,91,0.7)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_12px_24px_-8px_rgba(27,154,91,0.75)] ${disabledSoft}`,
  sky: `${press} bg-gradient-to-b from-[#36b0ee] to-[#1789c6] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_20px_-8px_rgba(23,137,198,0.7)]`,
  red: `${press} bg-gradient-to-b from-[#fb6b85] to-[#e11d48] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_20px_-8px_rgba(225,29,72,0.65)]`,
  gold: `${press} bg-gradient-to-b from-[#ffc933] to-[#f0a500] text-amber-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_20px_-8px_rgba(240,165,0,0.7)] ${disabledSoft}`,
  white: `${press} bg-white text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06),0_6px_16px_-8px_rgba(28,25,23,0.18)] ring-1 ring-stone-900/[0.08] hover:bg-stone-50`,
  // Kappa's notebook (the lessons): the green cover, and indigo after a wrong answer.
  cover: `${press} bg-[#3f5a3a] text-[#fffaf0] shadow-[0_4px_0_#2a3d27] hover:bg-[#46653f] active:shadow-[0_2px_0_#2a3d27] disabled:bg-[#e2d5b8] disabled:text-[#8a775a] disabled:shadow-none`,
  ai: `${press} bg-[#2f4a6b] text-[#fffaf0] shadow-[0_4px_0_#1f3350] hover:bg-[#36547a] active:shadow-[0_2px_0_#1f3350]`,
  ghost: `${press} text-stone-500 hover:translate-y-0 hover:bg-stone-100 hover:text-stone-800`,
};

/** A card that sits on the page like a tile. */
export function Tile({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-3xl border-2 border-stone-200 bg-white p-5 ${className}`}>{children}</section>;
}

/** A ring that fills as `value` approaches `max`. */
export function Ring({ value, max, size = 44, stroke = 5, color = "var(--color-xp)", children }: { value: number; max: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e7e5e4" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - ratio)} className="transition-[stroke-dashoffset] duration-700" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">{children}</span>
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
