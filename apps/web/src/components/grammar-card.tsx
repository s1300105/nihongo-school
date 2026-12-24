"use client";

import { Check, Lightbulb, ListChecks, TriangleAlert, Volume2, X } from "lucide-react";
import { useEffect } from "react";
import { useRuby, useRubyMixed } from "@/components/play/script";
import { prepareTaps, speak } from "@/components/play/sound";
import { Glossed } from "@/components/word-card";

export type GrammarDetailView = {
  form: string[];
  points: string[];
  examples: { ja: string; en: string; note?: string }[];
  mistakes: { wrong: string; right: string; why: string }[];
};

const SECTION = "text-xs font-extrabold tracking-[0.12em] uppercase";

/** A grammar point explained in full: how to make it, what to know, examples and mistakes to avoid. */
export function GrammarDetail({ d }: { d: GrammarDetailView }) {
  const ruby = useRuby();
  const mixed = useRubyMixed();
  useEffect(() => prepareTaps(d.examples.map((e) => ({ text: e.ja }))), [d]);
  return (
    <div className="space-y-5">
      {d.form.length ? (
        <section className="space-y-2">
          <p className={`${SECTION} text-violet-600`}>How to make it</p>
          <ul className="space-y-1.5">
            {d.form.map((f) => (
              <li key={f} className="jp rounded-xl bg-violet-50 px-3 py-2 text-[17px] font-bold text-violet-900 ring-1 ring-violet-200/70">
                {mixed(f)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {d.points.length ? (
        <section className="space-y-2">
          <p className={`${SECTION} flex items-center gap-1.5 text-amber-600`}>
            <Lightbulb className="size-3.5" aria-hidden /> Good to know
          </p>
          <ul className="space-y-2">
            {d.points.map((p) => (
              <li key={p} className="flex gap-2 text-[15px] leading-relaxed font-semibold text-stone-700">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-400" />
                <span>{mixed(p)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {d.examples.length ? (
        <section className="space-y-2">
          <p className={`${SECTION} flex items-center gap-1.5 text-sky-600`}>
            <ListChecks className="size-3.5" aria-hidden /> Examples
          </p>
          <ul className="space-y-2">
            {d.examples.map((e) => (
              <li key={e.ja} className="flex items-start gap-3 rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgba(28,25,23,0.05),0_6px_16px_-10px_rgba(28,25,23,0.2)] ring-1 ring-stone-900/[0.06]">
                <button type="button" onClick={() => speak(e.ja)} aria-label="Listen" className="mt-1 shrink-0 rounded-full p-1.5 text-sky-600 hover:bg-sky-50">
                  <Volume2 className="size-4" aria-hidden />
                </button>
                <span className="min-w-0">
                  <Glossed text={e.ja} className="jp block text-lg" />
                  <span className="block text-sm font-semibold text-stone-500">
                    {e.en}
                  </span>
                  {/* (a word in it is not split over two lines: 待っ・て) */}
                  {e.note ? <span className="mt-1 block w-fit max-w-full rounded-xl bg-stone-100 px-2.5 py-1 text-sm font-bold text-stone-600 [overflow-wrap:anywhere] [word-break:keep-all]">{mixed(e.note)}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {d.mistakes.length ? (
        <section className="space-y-2">
          <p className={`${SECTION} flex items-center gap-1.5 text-rose-600`}>
            <TriangleAlert className="size-3.5" aria-hidden /> Watch out
          </p>
          <ul className="space-y-2">
            {d.mistakes.map((m) => (
              <li key={m.wrong} className="rounded-2xl bg-rose-50/60 p-3 ring-1 ring-rose-200/70">
                <p className="jp flex items-center gap-2 text-[17px] text-rose-700/80 line-through decoration-rose-400/70">
                  <X className="size-4 shrink-0 text-rose-500" strokeWidth={3} aria-hidden />
                  {ruby(m.wrong)}
                </p>
                <p className="jp flex items-center gap-2 text-[17px] font-bold text-emerald-700">
                  <Check className="size-4 shrink-0 text-emerald-500" strokeWidth={3} aria-hidden />
                  {ruby(m.right)}
                </p>
                <p className="mt-1 text-sm font-semibold text-stone-600">{mixed(m.why)}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
