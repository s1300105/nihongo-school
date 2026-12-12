"use client";

import { useState } from "react";
import { Badge, buttonClass, fieldClass, inputClass } from "@/components/ui";
import type { Problem } from "@/lib/syllabus/check";

type Place = { id: string; label: string; town: string };
const KIND_JA: Record<Problem["kind"], string> = { word: "語", grammar: "文法", kana: "かな" };

/** Paste a draft and see what it uses before the chosen place teaches it. */
export function SyllabusChecker({ places }: { places: Place[] }) {
  const [placeId, setPlaceId] = useState(places[0]?.id ?? "");
  const [text, setText] = useState("");
  const [problems, setProblems] = useState<Problem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const towns = [...new Set(places.map((p) => p.town))];

  async function run() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/syllabus/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, placeId }),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.status === 400 ? "文章が長すぎるか、空です。" : `調べられませんでした（${res.status}）。`);
      return;
    }
    setProblems(((await res.json()) as { problems: Problem[] }).problems);
  }

  return (
    <div className="space-y-3">
      <select value={placeId} onChange={(e) => setPlaceId(e.target.value)} className={`${fieldClass} w-auto min-w-72`} aria-label="マス">
        {towns.map((t) => (
          <optgroup key={t} label={t}>
            {places
              .filter((p) => p.town === t)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        className={`${inputClass} jp`}
        placeholder="教材の文章を貼ってください"
        aria-label="文章"
      />
      <button type="button" className={buttonClass} onClick={run} disabled={busy || !text.trim() || !placeId}>
        {busy ? "調べています…" : "検査する"}
      </button>
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      {problems ? (
        problems.length === 0 ? (
          <p className="text-sm text-emerald-700">このマスまでに教える内容だけで書かれています。</p>
        ) : (
          <ul className="space-y-1 text-sm" aria-label="未習のもの">
            {problems.map((p, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-2">
                <Badge tone={p.why === "outside" ? "red" : "amber"}>{KIND_JA[p.kind]}</Badge>
                <span className="jp font-medium">{p.text}</span>
                <span className="text-stone-600">
                  {p.why === "outside" ? "シラバスにない（このランクでは教えない語）" : `未習：${p.label ?? ""}（${p.place}で教える）`}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
