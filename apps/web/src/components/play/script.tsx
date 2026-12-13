"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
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

/** The same, as an element. */
export function Shown({ text }: { text: string }) {
  return <>{useShowMixed()(text)}</>;
}
