"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { GrammarDetail, type GrammarDetailView } from "@/components/grammar-card";

/** One grammar point: its line, and the full explanation, made only once it is opened (163 of them at once are too much for a phone). */
export function GrammarPoint({ detail, children }: { detail: GrammarDetailView; children: React.ReactNode }) {
  const [opened, setOpened] = useState(false);
  return (
    <details
      onToggle={(e) => e.currentTarget.open && setOpened(true)}
      // (the lines off the screen are not laid out until they come near)
      className="group [content-visibility:auto] [contain-intrinsic-size:auto_6.5rem] rounded-3xl bg-white shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06] open:ring-violet-200"
    >
      <summary className="flex cursor-pointer list-none items-start gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{children}</span>
        <ChevronDown className="mt-1 size-5 shrink-0 text-stone-400 transition group-open:rotate-180" aria-hidden />
      </summary>
      {opened ? (
        <div className="border-t border-stone-100 p-4">
          <GrammarDetail d={detail} />
        </div>
      ) : null}
    </details>
  );
}
