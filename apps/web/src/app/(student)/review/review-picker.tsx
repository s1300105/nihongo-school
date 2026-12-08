"use client";

import { useRouter } from "next/navigation";

/** Rank and unit menus for the "other lessons" row; changing one shows that unit's lessons. */
export function ReviewPicker({
  lesson,
  rank,
  ranks,
  unit,
  units,
}: {
  lesson: string;
  rank: string;
  ranks: { id: string; label: string }[];
  unit: string;
  units: { id: string; label: string; empty: boolean }[];
}) {
  const router = useRouter();
  const go = (r: string, u?: string) => router.push(`/review?lesson=${lesson}&rank=${r}${u ? `&unit=${u}` : ""}`, { scroll: false });
  const sel =
    "rounded-xl border border-stone-200 bg-white py-2 pr-8 pl-3 text-sm shadow-sm focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Rank" value={rank} onChange={(e) => go(e.target.value)} className={`${sel} font-semibold`}>
        {ranks.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </select>
      <select aria-label="Unit" value={unit} onChange={(e) => go(rank, e.target.value)} className={`${sel} max-w-[70vw] sm:min-w-64`}>
        {units.map((u) => (
          <option key={u.id} value={u.id} disabled={u.empty}>
            {u.label}
          </option>
        ))}
      </select>
    </div>
  );
}
