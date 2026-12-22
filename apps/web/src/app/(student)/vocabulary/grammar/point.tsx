"use client";

import { ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import { grammarDetail } from "@/app/actions/words";
import { GrammarDetail } from "@/components/grammar-card";
import { GlossaryProvider } from "@/components/word-card";

type Full = NonNullable<Awaited<ReturnType<typeof grammarDetail>>>;

/** One grammar point: its line, and the full explanation, asked for as its line is pressed (all 163 of them weigh
 * more than the rest of the page many times over). */
export function GrammarPoint({ code, children }: { code: string; children: React.ReactNode }) {
  const [full, setFull] = useState<Full | "failed" | null>(null);
  const asked = useRef(false);
  const ask = () => {
    if (asked.current) return;
    asked.current = true;
    grammarDetail(code)
      .then((d) => setFull(d ?? "failed"))
      .catch(() => {
        asked.current = false;
        setFull("failed");
      });
  };
  return (
    <details
      onToggle={(e) => e.currentTarget.open && ask()}
      // (the lines off the screen are not laid out until they come near)
      className="group [content-visibility:auto] [contain-intrinsic-size:auto_6.5rem] rounded-3xl bg-white shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06] open:ring-violet-200"
    >
      <summary onPointerDown={ask} className="flex cursor-pointer list-none items-start gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{children}</span>
        <ChevronDown className="mt-1 size-5 shrink-0 text-stone-400 transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-stone-100 p-4">
        {full === "failed" ? (
          <p role="alert" className="font-bold text-stone-500">
            Could not load this.{" "}
            <button
              type="button"
              onClick={() => {
                asked.current = false;
                setFull(null);
                ask();
              }}
              className="font-extrabold text-violet-700 underline underline-offset-2"
            >
              Try again
            </button>
          </p>
        ) : full ? (
          <GlossaryProvider entries={full.words}>
            <GrammarDetail d={full.detail} />
          </GlossaryProvider>
        ) : (
          <p role="status" className="font-bold text-stone-500">Loading…</p>
        )}
      </div>
    </details>
  );
}
