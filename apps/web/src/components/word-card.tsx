"use client";

import { ArrowLeftRight, BookOpen, Bookmark, BookmarkCheck, Lightbulb, Link2, Volume2, X } from "lucide-react";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Furigana, RubyText } from "@/components/furigana";
import { useGate, useRuby, useRubyMixed } from "@/components/play/script";
import { useModal } from "@/components/modal";
import { afterSpeaking, prepareTaps, speak, speakWord } from "@/components/play/sound";
import { wordSpeechText } from "@/lib/speech";
import { gateMarked, romajiOf } from "@/lib/lesson/script";
import { isSaved, setSaved } from "@/app/actions/words";
import { alignRuby, hideRuby, rubyOf, rubySlice, standsAlone, wordAt } from "@/lib/furigana";
import { type GlossEntry, glossSegments, verbGroup, wordForms } from "@/lib/glossary";

/** One word explained: how it is written and read, what it means, a picture and an example, and the learner's
 * history with it. Shared by lessons (tap a word), the dictionary and readings. */
export function WordCard({ entry, saved, onSave }: { entry: GlossEntry; saved?: boolean | null; onSave?: () => void }) {
  const mixed = useRubyMixed();
  const gate = useGate();
  // What the card's buttons say, fetched as it opens.
  useEffect(() => {
    prepareTaps([{ text: wordSpeechText(entry.label, entry.reading) }, ...[entry.example, ...(entry.more ?? [])].flatMap((e) => (e ? [{ text: e.ja }] : []))]);
  }, [entry]);
  return (
    <div className="handwritten space-y-4">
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
          {gate ? <p className="text-base font-semibold text-stone-400">{romajiOf(entry.reading || entry.label)}</p> : null}
          <p className="mt-1 text-lg font-extrabold text-stone-800"><Furigana text={entry.meaning} /></p>
          {entry.pos ? <p className="mt-1 text-xs font-extrabold tracking-wide text-stone-400 uppercase">{posLabel(entry)}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => speakWord(entry.label, entry.reading)}
          aria-label="Listen"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#3f5a3a] text-[#fffaf0] shadow-[0_4px_0_#2a3d27] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_#2a3d27]"
        >
          <Volume2 className="size-5" aria-hidden />
        </button>
      </div>
      {entry.note ? (
        <p className="flex gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-[15px] leading-relaxed font-semibold text-amber-900 ring-1 ring-amber-200/70">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden />
          <span>{mixed(entry.note)}</span>
        </p>
      ) : null}
      <FormsTable entry={entry} />
      {entry.example ? (
        <button
          type="button"
          onClick={() => speak(entry.example!.ja)}
          className="block w-full rounded-2xl bg-stone-50 px-4 py-3 text-left ring-1 ring-stone-900/[0.05] hover:bg-stone-100"
        >
          <span className="jp block text-lg"><Furigana text={entry.example.ja} /></span>
          <span className="block text-sm font-semibold text-stone-500">{entry.example.en}</span>
        </button>
      ) : null}
      {entry.more?.length ? (
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold tracking-[0.12em] text-sky-600 uppercase">More examples</p>
          {entry.more.map((m) => (
            <button key={m.ja} type="button" onClick={() => speak(m.ja)} className="block w-full rounded-xl px-3 py-2 text-left hover:bg-stone-50">
              <span className="jp block text-[17px]"><Furigana text={m.ja} /></span>
              <span className="block text-sm font-semibold text-stone-500">{m.en}</span>
            </button>
          ))}
        </div>
      ) : null}
      {entry.opposite?.length || entry.related?.length ? (
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold text-stone-500">
          {entry.opposite?.length ? (
            <span className="flex items-center gap-1.5">
              <ArrowLeftRight className="size-4 text-amber-600" aria-hidden /> Opposite:
              {entry.opposite.map((o) => (
                <span key={o} className="jp rounded-lg bg-amber-50 px-2 py-0.5 text-base text-amber-700"><Furigana text={o} /></span>
              ))}
            </span>
          ) : null}
          {entry.related?.length ? (
            <span className="flex flex-wrap items-center gap-1.5">
              <Link2 className="size-4 text-sky-400" aria-hidden /> See also:
              {entry.related.map((o) => (
                <span key={o} className="jp rounded-lg bg-sky-50 px-2 py-0.5 text-base text-sky-700"><Furigana text={o} /></span>
              ))}
            </span>
          ) : null}
        </div>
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

const POS: Record<string, string> = {
  "i-adjective": "い-adjective",
  "na-adjective": "な-adjective",
  "pre-noun adjectival": "pre-noun word",
  numeric: "number",
};
function posLabel(e: GlossEntry) {
  const p = POS[e.pos ?? ""] ?? e.pos ?? "";
  return e.group ? `${p} · ${e.group === "ru" ? "る-verb" : "う-verb"}` : p;
}

/** A verb's or an adjective's polite forms. */
function FormsTable({ entry }: { entry: GlossEntry }) {
  const forms = wordForms(entry).filter(([k]) => !entry.formsNotYet?.includes(k));
  // (the forms' own readings: a dictionary word of any level has them, the lessons' list of readings may not)
  const read = new Map(entry.reading ? wordForms({ ...entry, label: entry.reading, group: verbGroup(entry) }) : []);
  if (!forms.length) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-extrabold tracking-[0.12em] text-amber-700 uppercase">Forms</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-2xl bg-amber-50/70 px-4 py-3 ring-1 ring-amber-200/60">
        {forms.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-sm font-bold text-amber-700">{k}</dt>
            <dd className="jp text-[17px] font-bold text-stone-800"><Furigana text={v} reading={read.get(k)} /></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A sheet from the bottom of the screen (a dialog on wide screens) with a word card. */
export function WordSheet({ entry, onClose }: { entry: GlossEntry | null; onClose: () => void }) {
  const box = useModal<HTMLDivElement>(!!entry, onClose);
  // Read the word once when its card opens (not again when the page around it re-renders), after the sentence it was
  // tapped in when that is still being read.
  useEffect(() => {
    if (!entry) return;
    return afterSpeaking(() => speakWord(entry.label, entry.reading));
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
  // The handwritten letters (Klee One) come with the first card opened, so the dictionary's own page stays light.
  // (A lesson has them already.)
  useEffect(() => {
    if (entry) void import("@fontsource/klee-one/600.css").catch(() => {});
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
    <div ref={box} tabIndex={-1} className="game fixed inset-0 z-[60] flex outline-none items-end justify-center bg-black/30 backdrop-blur-[2px] sm:items-center" onClick={onClose} role="dialog" aria-modal aria-label={`About ${entry.label}`}>
      <div
        className="animate-rise relative max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[2rem] bg-white p-6 pt-12 pb-8 shadow-2xl sm:rounded-[2rem]"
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

/** Japanese text whose known words can be tapped (dotted underline), with furigana. Without a glossary around it no
 * word can be tapped. `asked`: the question is how to read `mark`, so its furigana stays off
 * and its card, which has the reading, cannot be opened. `reading`: how the whole
 * text is read, when it is one word (開く: ひらく, not あく). */
export function Glossed({ text, className = "", mark, asked = false, reading }: { text: string; className?: string; mark?: string; asked?: boolean; reading?: string }) {
  const g = useContext(Glossary);
  const gate = useGate();
  const ruby = useRuby();
  const mixed = useRubyMixed();
  const segs = useMemo(() => (g ? glossSegments(text, g.entries, (from, to) => standsAlone(text, from, to)) : [{ text }]), [g, text]);
  // The highlighted word (a new word, or the word asked about): from where it stands to its end.
  const at = mark ? wordAt(text, mark) : -1;
  if (gate) {
    if (at < 0) return <span className={className}>{ruby(text)}</span>;
    // (the whole sentence's reading, cut at the word: its spaces and stops stay — konnichiwa. yoroshiku …)
    const cutAt = gateMarked(text, at, mark!, gate);
    if (cutAt)
      return (
        <span className={className}>
          <Furigana text={cutAt.before} />
          <span className={MARK}><Furigana text={cutAt.mark} /></span>
          <Furigana text={cutAt.after} />
        </span>
      );
    return (
      <span className={className}>
        {mixed(text.slice(0, at))}
        <span className={MARK}>{mixed(mark!)}</span>
        {mixed(text.slice(at + mark!.length))}
      </span>
    );
  }
  const hidden = asked && mark ? placesOf(text, mark) : [];
  const pieces = reading ? alignRuby(text, reading) : hidden.length ? hideRuby(rubyOf(text), hidden) : rubyOf(text);
  const part = (from: number, to: number) => <RubyText pieces={rubySlice(text, from, to, pieces)} />;
  // Each piece of text, with exactly the highlighted characters marked (a piece may hold more than the word: words
  // that cannot be tapped stay in one plain piece).
  let pos = 0;
  const marked = (t: string, from: number) => {
    const whole = part(from, from + t.length);
    if (at < 0) return whole;
    const a = Math.max(0, at - from);
    const b = Math.min(t.length, at + mark!.length - from);
    if (b <= 0 || a >= t.length) return whole;
    return (
      <>
        {part(from, from + a)}
        <span className={MARK}>{part(from + a, from + b)}</span>
        {part(from + b, from + t.length)}
      </>
    );
  };
  return (
    <span className={className}>
      {segs.map((s, i) => {
        const from = pos;
        pos += s.text.length;
        return s.entry && g && !hidden.some(([a, b]) => a < pos && b > from) ? (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              g.open(s.entry!);
            }}
            className="cursor-help rounded-sm underline decoration-emerald-500/60 decoration-dotted decoration-2 underline-offset-[5px] transition hover:bg-emerald-100/70"
          >
            {marked(s.text, from)}
          </button>
        ) : (
          <span key={i}>{marked(s.text, from)}</span>
        );
      })}
    </span>
  );
}

/** What a picture shows, in English, for a question asked by it (a screen reader's only way to know it). */
export function usePictureAlt(src: string | undefined): string {
  const g = useContext(Glossary);
  return (src && g?.entries.find((e) => e.picture === src)?.meaning) || "";
}

/** Everywhere a word's characters are in a text. */
function placesOf(text: string, word: string): [number, number][] {
  const out: [number, number][] = [];
  for (let i = text.indexOf(word); i >= 0; i = text.indexOf(word, i + word.length)) out.push([i, i + word.length]);
  return out;
}

/** How a highlighted word looks in its sentence. */
const MARK = "rounded-md bg-amber-200/80 px-0.5 font-bold text-amber-950 decoration-amber-700/60";
