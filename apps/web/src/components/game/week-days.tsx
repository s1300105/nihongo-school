import { Flame } from "lucide-react";
import type { WeekDay } from "@/lib/game";

/** The last seven days: a flame for each day studied. */
export function WeekDays({ week, className = "" }: { week: WeekDay[]; className?: string }) {
  return (
    <ol className={`flex justify-between ${className}`}>
      {week.map((d) => (
        <li key={d.day} className="flex flex-col items-center gap-1 text-xs font-bold text-stone-400">
          <span className={`flex size-8 items-center justify-center rounded-full ${d.studied ? "bg-flame text-white" : "bg-stone-100"}`}>
            {d.studied ? <Flame className="size-4" fill="currentColor" aria-label="Studied" /> : null}
          </span>
          {d.label}
        </li>
      ))}
    </ol>
  );
}
