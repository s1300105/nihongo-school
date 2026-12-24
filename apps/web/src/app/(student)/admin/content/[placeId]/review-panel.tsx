"use client";

import { AlertTriangle, Check, RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { ISSUE_LABEL, ISSUES, type Issue, type Review, type Shown, type Verdict } from "@/lib/admin-review";
import { clearReview, saveReview, setResolved } from "../actions";

export type Status = "none" | "ok" | "open" | "fixed";
export const statusOf = (r: Review | undefined): Status => (!r ? "none" : r.verdict === "ok" ? "ok" : r.resolved ? "fixed" : "open");

export function StatusDot({ status }: { status: Status }) {
  const cls = { none: "bg-stone-200", ok: "bg-emerald-500", open: "bg-rose-500", fixed: "bg-amber-400" }[status];
  const label = { none: "未確認", ok: "問題なし", open: "問題あり（未対応）", fixed: "問題あり（対応済み）" }[status];
  return <span className={`inline-block size-2.5 shrink-0 rounded-full ${cls}`} title={label} aria-label={label} />;
}

/** The reviews of a place by item, kept on the page as they are saved. */
export function useReviews(initial: Review[]) {
  const [reviews, setReviews] = useState(() => new Map(initial.map((r) => [r.item, r])));
  const set = (item: string, r: Review | null) =>
    setReviews((m) => {
      const n = new Map(m);
      if (r) n.set(item, r);
      else n.delete(item);
      return n;
    });
  return { reviews, set };
}

const when = (at: string) => new Date(at).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * The review of one thing: "問題なし" or "問題あり" with the kinds of problem and a comment; a problem can then be
 * marked as dealt with. `compact` is the one-line form for the lists of words, grammar and sentences.
 */
export function ReviewPanel({
  placeId,
  item,
  shown,
  review,
  onChange,
  onSaved,
  compact = false,
}: {
  placeId: string;
  item: string;
  shown: Shown;
  review: Review | undefined;
  onChange: (r: Review | null) => void;
  onSaved?: (verdict: Verdict) => void;
  compact?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [issues, setIssues] = useState<Set<Issue>>(new Set(review?.issues ?? []));
  const [comment, setComment] = useState(review?.comment ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = (verdict: Verdict) =>
    start(async () => {
      setError(null);
      const res = await saveReview({ placeId, item, shown, verdict, issues: [...issues], comment });
      if ("error" in res) return setError(res.error);
      onChange({ item, verdict, issues: verdict === "problem" ? [...issues] : [], comment: verdict === "problem" ? comment : "", resolved: false, updatedAt: res.updatedAt, shown });
      setEditing(false);
      onSaved?.(verdict);
    });
  const clear = () =>
    start(async () => {
      const res = await clearReview({ placeId, item });
      if ("error" in res) return setError(res.error);
      onChange(null);
      setIssues(new Set());
      setComment("");
    });
  const resolve = (resolved: boolean) =>
    start(async () => {
      const res = await setResolved({ placeId, item, resolved });
      if ("error" in res) return setError(res.error);
      if (review) onChange({ ...review, resolved });
    });
  const toggle = (i: Issue) =>
    setIssues((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  const form = (
    <div className="space-y-3 rounded-2xl bg-rose-50/60 p-3 ring-1 ring-rose-200">
      <div className="flex flex-wrap gap-1.5">
        {ISSUES.map(([code, label]) => (
          <button
            key={code}
            type="button"
            onClick={() => toggle(code)}
            aria-pressed={issues.has(code)}
            className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 transition ${issues.has(code) ? "bg-rose-500 text-white ring-rose-500" : "bg-white text-stone-600 ring-stone-200 hover:ring-rose-300"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={2000}
        rows={compact ? 2 : 3}
        placeholder="どこが、どうおかしいか（直し方の案があれば、それも）"
        className="w-full rounded-xl border-2 border-stone-200 bg-white px-3 py-2 text-sm font-bold focus:border-rose-300 focus:outline-none"
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => save("problem")} className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-extrabold text-white hover:bg-rose-600 disabled:opacity-50">
          問題として保存
        </button>
        <button type="button" disabled={pending} onClick={() => setEditing(false)} className="rounded-xl bg-white px-4 py-2 text-sm font-extrabold text-stone-500 ring-1 ring-stone-200">
          やめる
        </button>
      </div>
    </div>
  );

  const status = statusOf(review);
  return (
    <div className={compact ? "space-y-2" : "space-y-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-900/[0.06]"}>
      {!compact ? <p className="text-sm font-black text-stone-700">この画面の確認</p> : null}
      {review && !editing ? (
        <div className={`flex flex-wrap items-start gap-2 text-sm ${compact ? "" : ""}`}>
          {review.verdict === "ok" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-extrabold text-emerald-700">
              <Check className="size-4" aria-hidden /> 問題なし
            </span>
          ) : (
            <div className={`min-w-0 flex-1 rounded-2xl px-3 py-2 ${status === "fixed" ? "bg-amber-50 ring-1 ring-amber-200" : "bg-rose-50 ring-1 ring-rose-200"}`}>
              <p className={`flex items-center gap-1 font-extrabold ${status === "fixed" ? "text-amber-700" : "text-rose-700"}`}>
                <AlertTriangle className="size-4" aria-hidden /> 問題あり{status === "fixed" ? "（対応済み）" : ""}：{review.issues.map((i) => ISSUE_LABEL[i]).join("、") || "種類なし"}
              </p>
              {review.comment ? <p className="mt-1 font-bold whitespace-pre-wrap text-stone-700">{review.comment}</p> : null}
            </div>
          )}
          <span className="self-center text-xs font-bold text-stone-400">{when(review.updatedAt)}</span>
          <div className="flex flex-wrap gap-1.5 self-center">
            {review.verdict === "problem" ? (
              <>
                <button type="button" disabled={pending} onClick={() => setEditing(true)} className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-extrabold text-stone-600 hover:bg-stone-200">
                  直す
                </button>
                <button type="button" disabled={pending} onClick={() => resolve(!review.resolved)} className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-extrabold text-stone-600 hover:bg-stone-200">
                  {review.resolved ? "未対応に戻す" : "対応済みにする"}
                </button>
              </>
            ) : null}
            <button type="button" disabled={pending} onClick={clear} className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-extrabold text-stone-500 hover:bg-stone-200">
              <RotateCcw className="size-3" aria-hidden /> 取り消す
            </button>
          </div>
        </div>
      ) : editing ? (
        form
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => save("ok")}
            className={`inline-flex items-center gap-1 rounded-xl bg-emerald-500 font-extrabold text-white hover:bg-emerald-600 disabled:opacity-50 ${compact ? "px-3 py-1 text-xs" : "px-4 py-2 text-sm"}`}
          >
            <Check className="size-4" aria-hidden /> 問題なし
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setEditing(true)}
            className={`inline-flex items-center gap-1 rounded-xl bg-white font-extrabold text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50 ${compact ? "px-3 py-1 text-xs" : "px-4 py-2 text-sm"}`}
          >
            <AlertTriangle className="size-4" aria-hidden /> 問題あり
          </button>
        </div>
      )}
      {error ? <p className="text-sm font-bold text-rose-600">{error}</p> : null}
    </div>
  );
}

/** The lists of words, grammar and sentences, each with a one-line review. */
export function MaterialList({ placeId, title, rows, reviews: initial }: { placeId: string; title: string; rows: { item: string; hit?: boolean; shown: Shown; body: React.ReactNode }[]; reviews: Review[] }) {
  const { reviews, set } = useReviews(initial);
  const done = rows.filter((r) => reviews.has(r.item)).length;
  const hits = rows.filter((r) => r.hit).length; // (what was looked for, when the page was opened from the search)
  return (
    <details className="group rounded-3xl bg-white shadow-sm ring-1 ring-stone-900/[0.06]">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 font-black">
        <span>
          {title}（{rows.length}）
          {hits ? <span className="ml-1 rounded-full bg-amber-200 px-2 py-0.5 text-xs font-extrabold text-stone-800">検索に一致 {hits}</span> : null}
        </span>
        <span className="text-xs font-bold text-stone-400">
          確認 {done}/{rows.length}・開く
        </span>
      </summary>
      <ul className="divide-y divide-stone-100 border-t-2 border-stone-100">
        {rows.map((r) => (
          <li key={r.item} className={`flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-start ${r.hit ? "bg-amber-100" : ""}`}>
            <div className="flex min-w-0 flex-1 gap-2">
              <span className="mt-1.5">
                <StatusDot status={statusOf(reviews.get(r.item))} />
              </span>
              <div className="min-w-0">{r.body}</div>
            </div>
            <div className="sm:w-[22rem] sm:shrink-0">
              <ReviewPanel compact placeId={placeId} item={r.item} shown={r.shown} review={reviews.get(r.item)} onChange={(x) => set(r.item, x)} />
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
