"use client";

import { Check, Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Mascot } from "@/components/mascot";
import { useMore } from "@/components/more";
import { WordSheet } from "@/components/word-card";
import { moreWords } from "@/app/actions/words";
import type { GlossEntry } from "@/lib/glossary";
import { toKana } from "@/lib/lesson/kana";

export function DictionarySearch({ query, results, rest = 0 }: { query: string; results: GlossEntry[]; rest?: number }) {
  const router = useRouter();
  const path = usePathname();
  const [text, setText] = useState(query);
  const [open, setOpen] = useState<GlossEntry | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const { rows, more, restart } = useMore(results, rest ? { count: rest, load: () => moreWords(results.length) } : undefined);
  const [listed, setListed] = useState(query);
  if (listed !== query) {
    setListed(query);
    restart();
  }

  // Search as you type (a short pause first).
  useEffect(() => {
    if (text.trim() === query.trim()) return;
    const t = setTimeout(() => start(() => router.replace(text.trim() ? `${path}?q=${encodeURIComponent(text.trim())}` : path)), 300);
    return () => clearTimeout(t);
  }, [text, query, path, router]);
  useEffect(() => input.current?.focus(), []);

  const romaji = /[a-z]/i.test(text) ? toKana(text.toLowerCase(), true) : "";
  return (
    <div className="space-y-5">
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-stone-400" aria-hidden />
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search: 店, みせ, mise or shop"
          aria-label="Search words"
          autoCapitalize="off"
          autoComplete="off"
          spellCheck={false}
          className="jp w-full rounded-2xl bg-white py-4 pr-12 pl-12 text-lg shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_20px_-12px_rgba(28,25,23,0.25)] ring-1 ring-stone-900/[0.08] outline-none focus:ring-2 focus:ring-emerald-400 focus-visible:outline-none"
        />
        {text ? (
          <button type="button" onClick={() => setText("")} aria-label="Clear" className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1.5 text-stone-400 hover:bg-stone-100">
            <X className="size-5" aria-hidden />
          </button>
        ) : null}
      </label>
      {romaji && romaji !== text && !/[a-z]/i.test(romaji) ? <p className="-mt-2 text-sm font-bold text-stone-400">Also searching <span className="jp">{romaji}</span></p> : null}

      {!query.trim() ? <p className="text-sm font-extrabold tracking-wide text-stone-400 uppercase">{results.length ? "Words from your lessons" : ""}</p> : null}

      {results.length ? (
        <ul className={`space-y-2 transition-opacity ${pending ? "opacity-60" : ""}`}>
          {rows.map((w) => (
            <li key={`${w.code}|${w.label}`}>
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
                {w.seen ? (
                  <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-black text-emerald-700" title="In your lessons">
                    <Check className="size-3.5" strokeWidth={3} aria-hidden /> learned
                  </span>
                ) : null}
                {w.level ? <span className="w-9 shrink-0 text-right text-xs font-black text-stone-400">{w.level}</span> : null}
              </button>
            </li>
          ))}
          {more ? <li>{more}</li> : null}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <Mascot action="think" size={120} />
          <p className="font-bold text-stone-500">{query.trim() ? `No words found for “${query}”.` : "Search for a word, or finish a lesson to see your words here."}</p>
        </div>
      )}

      <p className="pt-4 text-xs font-semibold text-stone-400">
        Word levels and meanings: based on Jonathan Waller&apos;s JLPT Resources, JMdict (EDRDG, CC BY-SA 4.0) and stephenmk&apos;s yomitan-jlpt-vocab.
      </p>
      <WordSheet entry={open} onClose={() => setOpen(null)} />
    </div>
  );
}
