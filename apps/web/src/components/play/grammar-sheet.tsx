"use client";

import { ChevronDown, Lightbulb, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { grammarDetail } from "@/app/actions/words";
import { GrammarDetail } from "@/components/grammar-card";
import { useModal } from "@/components/modal";
import { GlossaryProvider } from "@/components/word-card";
import type { GrammarNote } from "@/lib/lesson/grammar";
import { useRubyMixed } from "./script";
import { stopSpeaking } from "./sound";

/** Under an answered question: opens the grammar of its sentence. Marked while it has a point the lesson brings that
 * the student has not opened. */
export function GrammarButton({ marked, onOpen }: { marked: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="mt-1 mb-0.5 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-amber-100 px-3 text-sm font-extrabold text-amber-800 transition hover:bg-amber-200"
    >
      <Lightbulb className="size-4" aria-hidden /> Grammar
      {marked ? <span className="rounded-md bg-[#c8402a] px-1.5 text-xs text-white">New</span> : null}
    </button>
  );
}

/** The points of one question, over the lesson: the first one open. Closed, the question is where it was. */
export function GrammarSheet({ notes, onClose }: { notes: readonly GrammarNote[]; onClose: () => void }) {
  const close = useCallback(() => {
    stopSpeaking();
    onClose();
  }, [onClose]);
  const box = useModal<HTMLDivElement>(true, close);
  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={(e) => e.target === e.currentTarget && close()}>
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-modal
        aria-label="Grammar"
        className="flex max-h-[85dvh] w-full max-w-xl animate-rise flex-col rounded-t-3xl bg-[#fffaf0] outline-none ring-[1.5px] ring-stone-200 sm:rounded-3xl"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <p className="inline-flex items-center gap-1.5 text-sm font-extrabold tracking-wide text-amber-700 uppercase">
            <Lightbulb className="size-4" aria-hidden /> Grammar
          </p>
          <button type="button" onClick={close} aria-label="Close" className="flex size-10 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 hover:text-stone-800">
            <X className="size-5" strokeWidth={2.8} aria-hidden />
          </button>
        </div>
        <div className="space-y-3 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {notes.map((n, i) => (
            <Point key={n.code} note={n} first={i === 0} />
          ))}
        </div>
      </div>
    </div>
  );
}

type Full = NonNullable<Awaited<ReturnType<typeof grammarDetail>>>;

/** One point. An older one's full explanation is asked for when it is opened; until then (or if it cannot be had) its
 * short one stands. */
function Point({ note, first }: { note: GrammarNote; first: boolean }) {
  const mixed = useRubyMixed();
  const [open, setOpen] = useState(first);
  const [full, setFull] = useState<Full | null>(null);
  const missing = !note.detail;
  useEffect(() => {
    if (!open || !missing) return;
    let here = true;
    grammarDetail(note.code)
      .then((d) => here && setFull(d))
      .catch(() => {});
    return () => void (here = false);
  }, [open, missing, note.code]);
  const short = { form: [], points: [], examples: note.examples, mistakes: [] };
  const body = <GrammarDetail d={note.detail ?? full?.detail ?? short} />;
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="group rounded-2xl bg-white ring-1 ring-stone-900/[0.08]">
      <summary className="flex cursor-pointer list-none items-start gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="jp block text-xl">
            {mixed(note.pattern)}
            {note.isNew ? <span className="ml-2 rounded-md bg-[#c8402a] px-1.5 py-0.5 align-middle font-sans text-xs font-extrabold text-white">New</span> : null}
          </span>
          <span className="mt-0.5 block font-semibold text-stone-600">{mixed(note.explanation)}</span>
        </span>
        <ChevronDown className="mt-1 size-5 shrink-0 text-stone-400 transition group-open:rotate-180" aria-hidden />
      </summary>
      {open ? <div className="border-t border-stone-100 p-4">{full ? <GlossaryProvider entries={full.words}>{body}</GlossaryProvider> : body}</div> : null}
    </details>
  );
}
