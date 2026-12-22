"use client";

import { Bookmark, Brain } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mascot } from "@/components/mascot";
import { useMore } from "@/components/more";
import { WordSheet } from "@/components/word-card";
import type { GlossEntry } from "@/lib/glossary";

export function WordList({ words }: { words: GlossEntry[] }) {
  const [open, setOpen] = useState<GlossEntry | null>(null);
  const router = useRouter();
  const { rows, more } = useMore(words);
  if (!words.length) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <Mascot action="think" size={130} />
        <p className="max-w-sm font-bold text-stone-500">
          No saved words yet. Open any word — in a lesson or in Search — and tap <span className="inline-flex items-center gap-1 text-stone-700"><Bookmark className="size-4" aria-hidden /> Save to your word list</span>.
        </p>
        <Link href="/vocabulary" className="font-extrabold text-emerald-700 hover:underline">
          Search for a word
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm font-extrabold tracking-wide text-stone-400 uppercase">
        {words.length} saved word{words.length === 1 ? "" : "s"}
      </p>
      <ul className="space-y-2">
        {rows.map((w) => (
          <li key={`${w.label}|${w.reading}`}>
            <button
              type="button"
              onClick={() => setOpen(w)}
              className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-[0_1px_2px_rgba(28,25,23,0.05),0_6px_16px_-10px_rgba(28,25,23,0.2)] ring-1 ring-stone-900/[0.06] transition hover:-translate-y-px"
            >
              {w.picture ? (
                // eslint-disable-next-line @next/next/no-img-element -- small static picture
                <img src={w.picture} alt="" width={44} height={44} className="size-10 shrink-0 object-contain" />
              ) : (
                <span className="size-10 shrink-0" />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="jp text-xl font-bold">{w.label}</span>
                  {w.reading && w.reading !== w.label ? <span className="jp truncate text-sm text-stone-500">{w.reading}</span> : null}
                </span>
                <span className="block truncate text-sm font-semibold text-stone-600">{w.meaning}</span>
              </span>
              {w.level ? <span className="w-9 shrink-0 text-right text-xs font-black text-stone-400">{w.level}</span> : null}
            </button>
          </li>
        ))}
        {more ? <li>{more}</li> : null}
      </ul>
      <Link href="/vocabulary/quiz" className="flex items-center justify-center gap-2 rounded-2xl py-3 font-extrabold text-emerald-700 hover:bg-emerald-50">
        <Brain className="size-5" aria-hidden /> Quiz yourself
      </Link>
      <WordSheet
        entry={open}
        onClose={() => {
          setOpen(null);
          router.refresh(); // (a word taken out of the list leaves it)
        }}
      />
    </div>
  );
}
