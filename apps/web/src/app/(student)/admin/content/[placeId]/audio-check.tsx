"use client";

import { Check, Play, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { speak } from "@/components/play/sound";
import { type SpeechLine, speechUrl } from "@/lib/speech";

const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

/** Every line the place's lessons can play: check which have a recording (the rest fall back to the browser's
 * voice), and listen to any of them. */
export function AudioCheck({ lines }: { lines: SpeechLine[] }) {
  const [found, setFound] = useState<Record<string, boolean>>({});
  const [checking, setChecking] = useState(false);
  const key = (l: SpeechLine) => `${l.voice}|${l.text}`;
  const check = async () => {
    setChecking(true);
    const out: Record<string, boolean> = {};
    for (let i = 0; i < lines.length; i += 8) {
      await Promise.all(
        lines.slice(i, i + 8).map(async (l) => {
          const r = await fetch(speechUrl(BASE, l.text, l.voice), { method: "HEAD" }).catch(() => null);
          out[key(l)] = !!r?.ok;
        }),
      );
      setFound({ ...out });
    }
    setChecking(false);
  };
  const missing = lines.filter((l) => found[key(l)] === false).length;
  const checked = Object.keys(found).length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={check} disabled={checking} className="rounded-2xl border-2 border-stone-300 px-4 py-2 text-sm font-extrabold hover:bg-stone-50 disabled:opacity-50">
          {checking ? "確認中…" : "録音があるか確認"}
        </button>
        <span className="text-sm font-bold text-stone-500">
          {lines.length} 本
          {checked ? (missing ? <span className="text-rose-600">・録音なし {missing} 本（ブラウザの声で読みます）</span> : <span className="text-kappa-strong">・すべて録音あり</span>) : ""}
        </span>
      </div>
      <ul className="max-h-96 divide-y divide-stone-100 overflow-y-auto rounded-2xl border-2 border-stone-100">
        {lines.map((l) => {
          const f = found[key(l)];
          return (
            <li key={key(l)} className="flex items-center gap-2 px-3 py-1.5 text-sm">
              <button onClick={() => speak(l.text, false, l.voice, l.say)} className="rounded-lg p-1 text-sky hover:bg-sky-50" aria-label="再生">
                <Play className="size-4" fill="currentColor" aria-hidden />
              </button>
              <span className="jp min-w-0 flex-1 truncate font-bold">{l.text}</span>
              <span className="shrink-0 text-xs font-bold text-stone-400">{l.voice}</span>
              {f === true ? <Check className="size-4 text-kappa" aria-label="録音あり" /> : f === false ? <TriangleAlert className="size-4 text-rose-500" aria-label="録音なし" /> : <span className="size-4" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
