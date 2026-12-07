"use client";

import { useState } from "react";
import { Badge, buttonClass, inputClass, secondaryButtonClass } from "@/components/ui";
import { type Analysis, type Level, LEVEL_JA, type Word } from "@/lib/levels/analyze";

type GrammarItem = {
  pattern: string;
  in_list: boolean;
  jlpt: number | null;
  example_from_text: string;
  above_level: boolean;
  meaning_en: string | null;
};
type GrammarResult = { items: GrammarItem[]; notes: string };

const STATUS_STYLE: Record<Word["status"], string> = {
  ok: "border-b border-stone-300",
  above: "bg-red-100 border-b-2 border-red-500",
  unknown: "bg-amber-100 border-b-2 border-amber-400",
};
const jlptLabel = (n: number | null) => (n ? `N${n}` : "リスト外");

/** Level research for a draft text: words, kanji and (with AI) grammar, against the set's level. */
export function LevelAnalyzer({
  initialText = "",
  initialLevel = "beginner",
  ownPattern,
  setId,
  compact = false,
}: {
  initialText?: string;
  initialLevel?: Level;
  ownPattern?: string;
  setId?: string;
  compact?: boolean;
}) {
  const [text, setText] = useState(initialText);
  const [level, setLevel] = useState<Level>(initialLevel);
  const [result, setResult] = useState<Analysis | null>(null);
  const [grammar, setGrammar] = useState<GrammarResult | null>(null);
  const [busy, setBusy] = useState<"" | "words" | "grammar">("");
  const [error, setError] = useState("");
  const [onlyIssues, setOnlyIssues] = useState(true);

  async function post<T>(url: string, body: object): Promise<T | null> {
    setError("");
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) {
      const msg = ((await res.json().catch(() => ({}))) as { error?: string }).error;
      setError(
        res.status === 503
          ? "AIが設定されていません（ANTHROPIC_MODEL）。"
          : res.status === 400
            ? "文章が長すぎるか、空です。"
            : `調べられませんでした（${msg ?? res.status}）。`,
      );
      return null;
    }
    return (await res.json()) as T;
  }

  async function runWords() {
    setBusy("words");
    setGrammar(null);
    const r = await post<Analysis>("/api/levels/analyze", { text, level });
    if (r) setResult(r);
    setBusy("");
  }

  async function runGrammar() {
    setBusy("grammar");
    const r = await post<GrammarResult>("/api/levels/grammar", { text, level, ownPattern, setId });
    if (r) setGrammar(r);
    setBusy("");
  }

  const words = result ? result.words.filter((w) => !onlyIssues || w.status !== "ok") : [];
  const wordByKey = new Map(result?.words.map((w) => [w.key, w]));

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={compact ? 5 : 8}
          maxLength={20000}
          placeholder="調べたい日本語の文章を貼り付けてください（教材の本文、例文、8つの表現など）"
          className={`${inputClass} jp`}
          aria-label="調べる文章"
        />
        <div className="flex flex-wrap items-center gap-2">
          <select value={level} onChange={(e) => setLevel(e.target.value as Level)} className={`${inputClass} w-44`} aria-label="レベル">
            {(Object.keys(LEVEL_JA) as Level[]).map((l) => (
              <option key={l} value={l}>
                {LEVEL_JA[l]}
              </option>
            ))}
          </select>
          <button onClick={runWords} disabled={!text.trim() || busy !== ""} className={buttonClass}>
            {busy === "words" ? "調べています…" : "語彙・漢字を調べる"}
          </button>
          <button onClick={runGrammar} disabled={!text.trim() || busy !== "" || text.length > 8000} className={secondaryButtonClass}>
            {busy === "grammar" ? "AIが調べています…" : "文法をAIで調べる"}
          </button>
          <span className="text-xs text-stone-500">{text.length.toLocaleString()}字</span>
        </div>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>

      {result ? (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label="レベル内の語の割合" value={`${Math.round(result.summary.coverage * 100)}%`} hint={`${result.summary.okTokens}/${result.summary.wordTokens}語（延べ）`} />
            <Stat label="レベルより上の語" value={result.summary.above} tone={result.summary.above ? "red" : "green"} />
            <Stat label="リストにない語" value={result.summary.unknown} tone={result.summary.unknown ? "amber" : "green"} />
            <Stat label="レベルより上の漢字" value={result.summary.kanjiAbove} tone={result.summary.kanjiAbove ? "red" : "green"} />
          </div>
          <p className="text-xs text-stone-500">
            異なり語数：
            {(["5", "4", "3", "2", "1"] as const).map((n) => `N${n} ${result.summary.byLevel[n]}`).join(" · ")} · リスト外 {result.summary.byLevel.none}
          </p>

          <div className="jp rounded-lg border border-stone-200 bg-stone-50 p-3 leading-loose whitespace-pre-wrap" data-testid="level-text">
            {result.segments.map((seg, i) => {
              const w = seg.word ? wordByKey.get(seg.word) : undefined;
              if (!w) return <span key={i}>{seg.text}</span>;
              return (
                <span key={i} className={STATUS_STYLE[w.status]} title={`${w.lemma}（${w.reading}）${jlptLabel(w.jlpt)}${w.meaning ? ` — ${w.meaning}` : ""}`}>
                  {seg.text}
                </span>
              );
            })}
          </div>
          <p className="text-xs text-stone-500">
            <span className="bg-red-100 px-1">赤</span>：{LEVEL_JA[result.level]}より上　<span className="bg-amber-100 px-1">黄</span>
            ：レベル表にない語（固有名詞・カタカナ語・複合語など。目で確認してください）　語にマウスを乗せると読み・レベル・意味が出ます。
          </p>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-medium">語彙</h3>
                <label className="flex items-center gap-1 text-xs">
                  <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} />
                  要確認の語だけ
                </label>
              </div>
              {words.length === 0 ? (
                <p className="text-sm text-green-700">{onlyIssues ? "すべてレベル内です。" : "語がありません。"}</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-stone-500">
                    <tr>
                      <th>語</th>
                      <th>レベル</th>
                      <th>意味</th>
                      <th>頻度</th>
                      <th>初出</th>
                      <th className="text-right whitespace-nowrap">回数</th>
                    </tr>
                  </thead>
                  <tbody>
                    {words.map((w) => (
                      <tr key={w.key} className="border-t border-stone-100 align-top">
                        <td className="jp py-1">
                          {w.lemma}
                          <span className="ml-1 text-xs text-stone-500">{w.reading}</span>
                        </td>
                        <td className="whitespace-nowrap">
                          <Badge tone={w.status === "above" ? "red" : w.status === "unknown" ? "amber" : "green"}>{jlptLabel(w.jlpt)}</Badge>
                          {w.ambiguous ? <span className="ml-1 text-xs text-amber-700" title="同じ書き方で別のレベルの語があります">?</span> : null}
                        </td>
                        <td className="text-xs text-stone-600">{w.meaning ?? (w.katakana ? "カタカナ語" : "")}</td>
                        <td className="pr-2 text-xs whitespace-nowrap">{w.common ? "よく使う" : ""}{w.frequencyRank ? ` 約${w.frequencyRank.toLocaleString()}位` : ""}</td>
                        <td className="text-xs">{w.firstSet ?? ""}</td>
                        <td className="text-right">{w.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div>
              <h3 className="mb-2 font-medium">漢字</h3>
              <div className="jp flex flex-wrap gap-1">
                {result.kanji.map((k) => (
                  <span
                    key={k.char}
                    title={`${k.char} ${jlptLabel(k.jlpt)}・${k.count}回`}
                    className={`rounded px-1.5 py-0.5 text-sm ${k.above ? "bg-red-100 text-red-800" : "bg-stone-100"}`}
                  >
                    {k.char}
                    <sub className="ml-0.5 text-[10px] text-stone-500">{k.jlpt ?? "-"}</sub>
                  </span>
                ))}
              </div>
              <p className="mt-1 text-xs text-stone-500">小さい数字はJLPTのレベル（-はリスト外）。</p>
            </div>
          </div>
        </>
      ) : null}

      {grammar ? (
        <div>
          <h3 className="mb-2 font-medium">文法（AI）</h3>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-stone-500">
              <tr>
                <th>文法項目</th>
                <th>レベル</th>
                <th>本文の例</th>
                <th>意味</th>
              </tr>
            </thead>
            <tbody>
              {grammar.items.map((g, i) => (
                <tr key={i} className={`border-t border-stone-100 align-top ${g.above_level ? "bg-red-50" : ""}`}>
                  <td className="jp py-1">{g.pattern}</td>
                  <td className="whitespace-nowrap">
                    <Badge tone={g.above_level ? "red" : g.in_list ? "green" : "amber"}>{g.in_list ? jlptLabel(g.jlpt) : "リスト外"}</Badge>
                  </td>
                  <td className="jp text-xs">{g.example_from_text}</td>
                  <td className="text-xs text-stone-600">{g.meaning_en ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {grammar.notes ? <p className="mt-2 text-sm text-stone-600">{grammar.notes}</p> : null}
          <p className="mt-1 text-xs text-stone-500">AIが文法リストと照らし合わせた結果です。判断に迷う項目は人が確認してください。</p>
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "red" | "green" | "amber" }) {
  const color = tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : tone === "green" ? "text-green-700" : "";
  return (
    <div className="rounded-lg border border-stone-200 p-3">
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`text-2xl font-semibold ${color}`}>{value}</div>
      {hint ? <div className="text-xs text-stone-500">{hint}</div> : null}
    </div>
  );
}
