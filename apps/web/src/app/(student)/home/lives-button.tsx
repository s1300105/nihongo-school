"use client";

import { CalendarCheck, Check, Video, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type LiveItem = {
  unitId: string;
  position: number;
  title: string;
  color: string; // the unit's background class
  when: string | null; // booked time, formatted
  teacher: string | null;
  join: string | null; // meeting link, once it is close
};

/**
 * The Lives still to do, behind one button: the button shows how many of the allowed ones are taken (dots),
 * and opens the list with a Book (or the booked time) for each.
 */
export function LivesButton({ items, max }: { items: LiveItem[]; max: number }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const full = items.length >= max;

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Lives to do: ${items.length} of ${max}`}
        className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-semibold shadow-sm ring-1 transition ${
          full ? "bg-amber-50 text-amber-900 ring-amber-300" : "bg-white text-stone-800 ring-stone-200 hover:ring-stone-300"
        }`}
      >
        <Video className="size-4" aria-hidden /> Lives
        <span className="flex gap-1" aria-hidden>
          {Array.from({ length: Math.max(max, items.length) }, (_, i) => (
            <span key={i} className={`size-2.5 rounded-full ${i < items.length ? (full ? "bg-amber-500" : "bg-brand") : "bg-stone-200"}`} />
          ))}
        </span>
      </button>

      {open ? (
        <div className="absolute right-0 z-30 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-lift)] ring-1 ring-stone-200">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
            <p className="font-semibold text-stone-900">
              Lives to do <span className={full ? "text-amber-700" : "text-stone-400"}>{items.length}/{max}</span>
            </p>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700" aria-label="Close">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          {items.length ? (
            <ul className="divide-y divide-stone-100">
              {items.map((x) => (
                <li key={x.unitId} className="flex items-center gap-3 px-4 py-3">
                  <span className={`flex h-9 w-12 shrink-0 items-center justify-center rounded-xl text-white ${x.color}`}>
                    <Video className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-stone-500">Unit {x.position}</span>
                    <span className="block truncate font-medium text-stone-900">{x.title}</span>
                    {x.when ? (
                      <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-stone-600">
                        <CalendarCheck className="size-3.5" aria-hidden /> {x.when}
                        {x.teacher ? <span className="text-stone-400">· {x.teacher}</span> : null}
                      </span>
                    ) : null}
                  </span>
                  {x.join ? (
                    <a href={x.join} target="_blank" rel="noreferrer" className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-strong">
                      Join
                    </a>
                  ) : (
                    <Link
                      href={`/live/${x.unitId}`}
                      className={x.when ? "rounded-lg px-3 py-1.5 text-sm font-semibold text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50" : "rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-strong"}
                    >
                      {x.when ? "Change" : "Book"}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 px-4 py-5 text-sm font-medium text-emerald-700">
              <Check className="size-4" strokeWidth={3} aria-hidden /> All done
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
