"use client";

import { ArrowDown, Check, ClipboardCopy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ISSUES, type Issue, issuesText } from "@/lib/admin-review";
import { type Answer, type CheckSentence, type SentenceSet, shownOfSentence, tally, type TalkLine, type WordSentences } from "@/lib/sentence-check";
import { markWrong, passSentences, uncheckSentence } from "./actions";

/** What can be odd about a sentence, of the kinds the reviews know. */
const KINDS: Issue[] = ["ja", "en", "untaught", "other"];
const LABEL = new Map<string, string>(ISSUES);
type Answers = Readonly<Record<string, Answer | undefined>>;

/** A Chapter's sentences by word. A tick is on the screen at once and saved behind it; one that could not be saved goes
 * back to what is saved, and says so. */
export function SentenceList({ placeId, code, words, answers: initial, set }: { placeId: string; code: string; words: WordSentences[]; answers: Record<string, Answer>; set: SentenceSet }) {
  const talks = set === "talk";
  const unit = talks ? "会話" : "文";
  const [answers, setAnswers] = useState<Answers>(initial);
  const [saving, setSaving] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [copied, setCopied] = useState(false);
  const saved = useRef<Answers>(initial);
  const latest = useRef(new Map<string, number>()); // each sentence's newest change, so an older one's failure does not undo it
  const change = useRef(0);

  const put = async (sentences: CheckSentence[], answer: Answer | undefined, send: () => Promise<{ ok: true } | { error: string }>) => {
    const mine = ++change.current;
    const to = Object.fromEntries(sentences.map((x) => [x.item, answer]));
    for (const x of sentences) latest.current.set(x.item, mine);
    setAnswers((a) => ({ ...a, ...to }));
    setCopied(false);
    setSaving((n) => n + 1);
    let problem: string | null = null;
    try {
      const res = await send();
      if ("error" in res) problem = res.error;
    } catch {
      problem = "通信できませんでした";
    }
    setSaving((n) => n - 1);
    if (!problem) {
      saved.current = { ...saved.current, ...to };
      setError(null);
      return;
    }
    setError(`保存できなかったので、印を元に戻しました。もう一度押してください（${problem}）`);
    const back = Object.fromEntries(sentences.filter((x) => latest.current.get(x.item) === mine).map((x) => [x.item, saved.current[x.item]]));
    setAnswers((a) => ({ ...a, ...back }));
  };
  const wrong = (x: CheckSentence, issues: Issue[], comment: string) => void put([x], { verdict: "problem", issues, comment }, () => markWrong({ placeId, sentence: x, issues, comment }));
  const uncheck = (x: CheckSentence) => void put([x], undefined, () => uncheckSentence({ placeId, item: x.item }));
  const pass = (xs: CheckSentence[]) => void put(xs, { verdict: "ok", issues: [], comment: "" }, () => passSentences({ placeId, sentences: xs }));

  const now = tally(words, (x) => answers[x.item]);
  const leftOf = (w: WordSentences) => w.sentences.filter((x) => !answers[x.item]);
  const wrongOf = (w: WordSentences) => w.sentences.filter((x) => answers[x.item]?.verdict === "problem");
  const next = words.findIndex((w) => leftOf(w).length);
  const list = words.map((w, i) => ({ w, i })).filter(({ w }) => !onlyWrong || wrongOf(w).length);
  const copy = () => {
    const rows = words.flatMap((w) =>
      wrongOf(w).map((x) => ({ place: `${code}「${w.word}」`, review: { item: x.item, ...answers[x.item]!, resolved: false, updatedAt: "", shown: shownOfSentence(x) } })),
    );
    void navigator.clipboard.writeText(issuesText([...new Map(rows.map((r) => [r.review.item, r])).values()])).then(() => setCopied(true));
  };

  return (
    <div className="space-y-4">
      <p className="text-sm font-bold text-stone-500">
        {talks
          ? "1 つの会話を、上から順に読みます。続きとして自然なら「問題なし」を押し、おかしければチェックを入れて、どこがおかしいかを書きます。教材に入るのは、問題なしにした会話だけです。"
          : `おかしい文にチェックを入れます。押すとすぐ保存されます。単語の文を見終わったら「残りは問題なし」を押します。${set === "draft" ? "教材に入るのは、問題なしにした文だけです。" : ""}`}
      </p>
      <div className="sticky top-16 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-white px-3 py-2 sm:gap-x-4 sm:px-4 sm:py-3 text-sm font-extrabold shadow-md ring-1 ring-stone-200">
        <span className="font-mono text-base">{code}</span>
        <span>
          未点検 {now.left}
          <span className="font-bold text-stone-400"> / {now.all} {talks ? "本" : "文"}</span>
        </span>
        <span className="text-rose-600">おかしい {now.wrong}</span>
        <span className="hidden text-emerald-700 sm:inline">問題なし {now.ok}</span>
        <span className="text-xs font-bold text-stone-400" role="status">
          {saving ? "保存中…" : ""}
        </span>
        <span className="flex flex-wrap gap-2 sm:ml-auto">
          {now.wrong || onlyWrong ? (
            <button type="button" aria-pressed={onlyWrong} onClick={() => setOnlyWrong((x) => !x)} className={`rounded-xl px-2.5 py-1.5 ring-1 sm:px-3 ${onlyWrong ? "bg-rose-600 text-white ring-rose-600" : "bg-white text-rose-700 ring-rose-200 hover:bg-rose-50"}`}>
              おかしい{unit}だけ
            </button>
          ) : null}
          {now.wrong ? (
            <button type="button" onClick={copy} className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50">
              <ClipboardCopy className="hidden size-4 sm:block" aria-hidden /> {copied ? "コピーしました" : "コピー"}
            </button>
          ) : null}
          {next >= 0 && !onlyWrong ? (
            <button type="button" onClick={() => document.getElementById(`word-${next}`)?.scrollIntoView({ behavior: "smooth" })} className="inline-flex items-center gap-1 rounded-xl bg-stone-800 px-3 py-1.5 text-white hover:bg-stone-700">
              <ArrowDown className="size-4" aria-hidden /> 次の未点検
            </button>
          ) : null}
        </span>
        {error ? (
          <p role="alert" className="w-full font-bold text-rose-600">
            {error}
          </p>
        ) : null}
      </div>
      {onlyWrong && !list.length ? <p className="font-bold text-stone-500">おかしい{unit}はありません。</p> : null}
      {list.map(({ w, i }) => {
        const left = leftOf(w);
        return (
          <section key={w.word} id={`word-${i}`} className="scroll-mt-44 overflow-hidden rounded-3xl border-2 border-stone-200 bg-white sm:scroll-mt-36">
            <div className="flex flex-wrap items-baseline gap-x-3 border-b-2 border-stone-100 px-4 py-3 sm:px-5">
              <h2 className="jp text-xl font-black">{w.word}</h2>
              {w.reading ? <span className="jp text-sm font-bold text-stone-500">{w.reading}</span> : null}
              {w.meaning ? <span className="text-sm font-bold text-stone-500">{w.meaning}</span> : null}
              {talks ? null : <span className="ml-auto text-sm font-extrabold text-stone-400">{w.sentences.length} 文</span>}
            </div>
            <ul className="divide-y divide-stone-100">
              {(onlyWrong ? wrongOf(w) : w.sentences).map((x) => (
                <Row key={x.item} x={x} answer={answers[x.item]} onWrong={(issues, comment) => wrong(x, issues, comment)} onUncheck={() => uncheck(x)} />
              ))}
            </ul>
            {onlyWrong ? null : (
              <div className="border-t-2 border-stone-100 px-4 py-3 sm:px-5">
                {left.length ? (
                  <button type="button" onClick={() => pass(left)} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-extrabold text-white hover:bg-emerald-700">
                    <Check className="size-4" aria-hidden /> {talks ? "問題なし" : left.length === w.sentences.length ? `${left.length} 文とも問題なし` : `残りの ${left.length} 文は問題なし`}
                  </button>
                ) : (
                  <p className="flex items-center gap-1.5 py-2 text-sm font-extrabold text-emerald-700">
                    <Check className="size-4" aria-hidden /> 点検済み
                  </p>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** A talk in the order the student meets it: the scene, each line with its English, and for a reply the hint it is made from. */
function Talk({ lines }: { lines: TalkLine[] }) {
  return (
    <span className="min-w-0 flex-1 space-y-2">
      {lines.map((l, i) => (
        <span key={i} className="block">
          {l.scene ? <span className="mb-1 block text-sm font-bold text-stone-500">場面：{l.scene}</span> : null}
          <span className={`block rounded-2xl px-3 py-2 ${l.hint ? "ml-6 bg-sky-50" : "mr-6 bg-stone-100"}`}>
            <span className="block text-xs font-extrabold text-stone-500">{l.hint ? "生徒の返事" : l.who}</span>
            {l.hint ? <span className="block text-sm font-bold text-sky-800">ヒント：{l.hint}</span> : null}
            <span className="jp block text-lg leading-snug font-bold">{l.ja}</span>
            {l.en ? <span className="block text-sm text-stone-500">{l.en}</span> : null}
          </span>
        </span>
      ))}
    </span>
  );
}

/** A sentence with its tick; once ticked, what is odd can be said too. */
function Row({ x, answer, onWrong, onUncheck }: { x: CheckSentence; answer: Answer | undefined; onWrong: (issues: Issue[], comment: string) => void; onUncheck: () => void }) {
  const odd = answer?.verdict === "problem";
  const [comment, setComment] = useState(answer?.comment ?? ""); // (kept when the tick is taken off, for a tick by mistake)
  const issues = answer?.issues ?? [];
  // what is typed is saved a moment after the last key, and at once on leaving the field
  const unsaved = odd && comment !== answer.comment;
  const save = useRef(() => {});
  useEffect(() => {
    save.current = () => {
      if (unsaved) onWrong(issues, comment);
    };
  });
  useEffect(() => {
    const t = setTimeout(() => save.current(), 1000);
    return () => clearTimeout(t);
  }, [comment]);
  return (
    <li className={odd ? "bg-rose-50" : ""}>
      <label className="flex cursor-pointer items-start gap-3 px-4 py-2.5 hover:bg-stone-900/[0.03] sm:px-5">
        <input type="checkbox" checked={odd} onChange={() => (odd ? onUncheck() : onWrong([], comment))} aria-label={`おかしい：${x.ja}`} className="mt-0.5 size-6 shrink-0 cursor-pointer accent-rose-600" />
        {x.talk ? (
          <Talk lines={x.talk} />
        ) : (
          <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
            <span className="jp block text-lg leading-snug font-bold sm:flex-1">{x.ja}</span>
            <span className="block text-sm text-stone-500 sm:flex-1">{x.en}</span>
          </span>
        )}
        {answer?.verdict === "ok" ? <Check className="mt-1 size-5 shrink-0 text-emerald-600" aria-label="問題なし" /> : <span className="size-5 shrink-0" />}
      </label>
      {odd ? (
        <div className="space-y-2 px-4 pb-3 pl-13 sm:pr-5 sm:pl-14">
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((k) => {
              const on = issues.includes(k);
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => onWrong(on ? issues.filter((i) => i !== k) : [...issues, k], comment)} className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${on ? "bg-rose-600 text-white ring-rose-600" : "bg-white text-stone-600 ring-stone-200 hover:ring-rose-300"}`}>
                  {LABEL.get(k)}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={comment}
            maxLength={2000}
            onChange={(e) => setComment(e.target.value)}
            onBlur={() => save.current()}
            aria-label="メモ"
            placeholder="メモ（書かなくてもよい）：どこがおかしいか、直し方の案"
            className="w-full rounded-xl border-2 border-stone-200 bg-white px-3 py-2 text-sm font-bold focus:border-rose-300 focus:outline-none"
          />
        </div>
      ) : null}
    </li>
  );
}
