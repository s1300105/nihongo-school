"use client";

import { BookOpen, Bookmark, BookmarkCheck, Volume2, X } from "lucide-react";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { speak, speakWord } from "@/components/play/sound";
import { isSaved, setSaved } from "@/app/actions/words";
import { type GlossEntry, glossSegments } from "@/lib/glossary";

/** One word explained: how it is written and read, what it means, a picture and an example, and the learner's
 * history with it. Shared by lessons (tap a word), the dictionary and readings. */
export function WordCard({ entry, saved, onSave }: { entry: GlossEntry; saved?: boolean | null; onSave?: () => void }) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-4">
        {entry.picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- small static picture
          <img src={entry.picture} alt="" width={88} height={88} className="size-20 shrink-0 object-contain" />
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="jp text-4xl leading-tight font-bold">{entry.label}</p>
            {entry.level ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-700">{entry.level}</span> : null}
          </div>
          {entry.reading && entry.reading !== entry.label ? <p className="jp text-lg text-stone-500">{entry.reading}</p> : null}
          <p className="mt-1 text-lg font-extrabold text-stone-800">{entry.meaning}</p>
        </div>
        <button
          type="button"
          onClick={() => speakWord(entry.label, entry.reading)}
          aria-label="Listen"
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#36b0ee] to-[#1789c6] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_8px_18px_-8px_rgba(23,137,198,0.75)] active:scale-95"
        >
          <Volume2 className="size-5" aria-hidden />
        </button>
      </div>
      {entry.example ? (
        <button
          type="button"
          onClick={() => speak(entry.example!.ja)}
          className="block w-full rounded-2xl bg-stone-50 px-4 py-3 text-left ring-1 ring-stone-900/[0.05] hover:bg-stone-100"
        >
          <span className="jp block text-lg">{entry.example.ja}</span>
          <span className="block text-sm font-semibold text-stone-500">{entry.example.en}</span>
        </button>
      ) : null}
      {onSave ? (
        <button
          type="button"
          onClick={onSave}
          disabled={saved === null}
          className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 font-extrabold transition disabled:opacity-60 ${
            saved ? "bg-emerald-50 text-emerald-700 ring-2 ring-emerald-300" : "bg-white text-stone-700 ring-1 ring-stone-900/[0.1] hover:bg-stone-50"
          }`}
        >
          {saved ? <BookmarkCheck className="size-5" aria-hidden /> : <Bookmark className="size-5" aria-hidden />}
          {saved ? "In your word list" : "Save to your word list"}
        </button>
      ) : null}
      {entry.where || entry.seen ? (
        <p className="flex items-center gap-2 text-sm font-bold text-stone-500">
          <BookOpen className="size-4 text-emerald-600" aria-hidden />
          {entry.where ? `Learned at ${entry.where}` : "In your lessons"}
          {entry.seen ? ` · met ${entry.seen} time${entry.seen === 1 ? "" : "s"}` : ""}
        </p>
      ) : null}
    </div>
  );
}

/** A sheet from the bottom of the screen (a dialog on wide screens) with a word card. */
export function WordSheet({ entry, onClose }: { entry: GlossEntry | null; onClose: () => void }) {
  const close = useRef(onClose);
  close.current = onClose;
  // Read the word once when its card opens (not again when the page around it re-renders).
  useEffect(() => {
    if (!entry) return;
    speakWord(entry.label, entry.reading);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entry]);
  // Whether the word is in the student's list (null while it is being looked up or saved).
  const [saved, setSavedState] = useState<boolean | null>(null);
  useEffect(() => {
    if (!entry) return;
    let live = true;
    setSavedState(null);
    isSaved(entry.label, entry.reading ?? "")
      .then((v) => live && setSavedState(v))
      .catch(() => live && setSavedState(false));
    return () => {
      live = false;
    };
  }, [entry]);
  const toggle = () => {
    if (!entry || saved === null) return;
    const want = !saved;
    setSavedState(null);
    setSaved(entry, want)
      .then((v) => setSavedState(v))
      .catch(() => setSavedState(!want));
  };
  if (!entry) return null;
  return (
    <div className="game fixed inset-0 z-[60] flex items-end justify-center bg-black/30 backdrop-blur-[2px] sm:items-center" onClick={onClose} role="dialog" aria-label={`About ${entry.label}`}>
      <div
        className="animate-rise relative w-full max-w-md rounded-t-[2rem] bg-white p-6 pt-12 pb-8 shadow-2xl sm:rounded-[2rem]"
        onClick={(e) => e.stopPropagation()}
      >
        <span aria-hidden className="absolute top-2.5 left-1/2 h-1.5 w-10 -translate-x-1/2 rounded-full bg-stone-200 sm:hidden" />
        <button type="button" onClick={onClose} aria-label="Close" className="absolute top-3 right-3 rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700">
          <X className="size-5" aria-hidden />
        </button>
        <WordCard entry={entry} saved={saved} onSave={toggle} />
      </div>
    </div>
  );
}

const Glossary = createContext<{ entries: GlossEntry[]; open: (e: GlossEntry) => void } | null>(null);

/** Makes words in <Glossed> texts below it tappable, each opening its card. */
export function GlossaryProvider({ entries, children }: { entries: GlossEntry[]; children: React.ReactNode }) {
  const [shown, setShown] = useState<GlossEntry | null>(null);
  const value = useMemo(() => ({ entries, open: setShown }), [entries]);
  return (
    <Glossary.Provider value={value}>
      {children}
      <WordSheet entry={shown} onClose={() => setShown(null)} />
    </Glossary.Provider>
  );
}

/** Japanese text whose known words can be tapped (dotted underline). Plain text without a glossary around it. */
export function Glossed({ text, className = "" }: { text: string; className?: string }) {
  const g = useContext(Glossary);
  const segs = useMemo(() => (g ? glossSegments(text, g.entries) : [{ text }]), [g, text]);
  return (
    <span className={className}>
      {segs.map((s, i) =>
        s.entry && g ? (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              g.open(s.entry!);
            }}
            className="cursor-help rounded-sm underline decoration-emerald-500/60 decoration-dotted decoration-2 underline-offset-[5px] transition hover:bg-emerald-100/70"
          >
            {s.text}
          </button>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </span>
  );
}
