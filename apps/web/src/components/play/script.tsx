"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { RubyText } from "@/components/furigana";
import { alignRuby, type RubyPiece, rubyOf, rubySlice } from "@/lib/furigana";
import { gateLoose, gateText, type ScriptGate } from "@/lib/lesson/script";

/** A script gate as the server sends it (plain arrays). */
export type ScriptGateData = { chars: string[]; rules: string[]; readings: [string, [string, string][]][]; words: [string, string][] };

const Ctx = createContext<ScriptGate | null>(null);

/** Shows Japanese only in kana the learner has learned (others in romaji) for everything below it. */
export function ScriptProvider({ gate, children }: { gate?: ScriptGateData | null; children: React.ReactNode }) {
  const value = useMemo<ScriptGate | null>(() => {
    if (!gate) return null;
    const words = new Map(gate.words);
    // Every piece of every text, so a tile or a word shown alone finds its reading too.
    for (const [, pairs] of gate.readings) for (const [s, r] of pairs) if (!words.has(s)) words.set(s, r);
    return { known: { chars: new Set(gate.chars), rules: new Set(gate.rules) }, readings: new Map(gate.readings), words };
  }, [gate]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Whether a gate is on (some kana not learned yet). */
export const useGate = () => useContext(Ctx);

/** A function that turns a Japanese text into what the learner can read. */
export function useShow() {
  const g = useContext(Ctx);
  return useCallback((text: string) => gateText(text, g), [g]);
}

const JP_RUN = /[぀-ヿ一-鿿々〜ー。、？！「」・]+/g;

/** A function for text that mixes Japanese with English (a grammar note, an answer such as 「たぬき — tanuki」):
 * its Japanese shown as the learner can read it. */
export function useShowMixed() {
  const g = useContext(Ctx);
  return useCallback(
    (text: string) => {
      if (!g) return text;
      if (g.readings.has(text)) return gateText(text, g);
      // Each sentence on its own: the readings are kept per sentence.
      return text.replace(JP_RUN, (run) => run.split(/(?<=[。？！])/).filter(Boolean).map((x) => gateLoose(x, g)).join(" "));
    },
    [g],
  );
}

/** What is known about a text shown with furigana: the text `before` and `after` it (一日 after 六月 is ついたち), and
 * how some words are read when they stand alone (`readings`: 開く → ひらく, not あく). */
export type RubyHints = { before?: string; after?: string; readings?: Record<string, string> };

/** A text as the learner can read it, in pieces: each kanji it still has with its reading. */
export function useRubyPieces() {
  const show = useShow();
  return useCallback(
    (text: string, { before = "", after = "", readings }: RubyHints = {}): readonly RubyPiece[] => {
      const shown = show(text);
      if (shown !== text) return rubyOf(shown);
      const word = readings && Object.keys(readings).find((w) => text === w || text.startsWith(`${w} — `));
      if (word) return [...alignRuby(word, readings[word]), ...rubyOf(text.slice(word.length))];
      return before || after ? rubySlice(before + text + after, before.length, before.length + text.length) : rubyOf(text);
    },
    [show],
  );
}

/** A function that turns a Japanese text into what the learner can read, with furigana on its kanji. */
export function useRuby() {
  const pieces = useRubyPieces();
  return useCallback((text: string, hints?: RubyHints) => <RubyText pieces={pieces(text, hints)} />, [pieces]);
}

/** The same, for text that mixes Japanese with English. */
export function useRubyMixed() {
  const mixed = useShowMixed();
  return useCallback((text: string) => <RubyText pieces={rubyOf(mixed(text))} />, [mixed]);
}

/** The same, as an element. */
export function Shown({ text, readings }: { text: string; readings?: Record<string, string> }) {
  const mixed = useShowMixed();
  const pieces = useRubyPieces();
  const shown = mixed(text);
  return <RubyText pieces={shown === text ? pieces(text, { readings }) : rubyOf(shown)} />;
}
