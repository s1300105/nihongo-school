/** Small chart pieces built from plain HTML, server-rendered. Hover and keyboard focus show a tooltip (CSS only). */

/** Focusable so the tooltip also opens from the keyboard. */
export function Tip({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <span tabIndex={0} aria-label={label} className={`group/tip relative inline-flex ${className}`}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-stone-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition group-hover/tip:opacity-100 group-focus/tip:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

/** One ratio against its whole: a thin track of the same hue, filled up to the value. */
export function Meter({ value, max, tone = "emerald", label }: { value: number; max: number; tone?: "emerald" | "brand"; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const [track, fill] = tone === "brand" ? ["bg-brand-muted/70", "bg-brand"] : ["bg-emerald-100", "bg-emerald-500"];
  return (
    <div className={`h-2 overflow-hidden rounded-full ${track}`} role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <div className={`h-full rounded-full ${fill}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
