"use client";

import { AlertTriangle, ClipboardCopy, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { ISSUE_LABEL, type Review } from "@/lib/admin-review";
import { setResolved } from "../actions";

type Row = { placeId: string; n: number | null; place: string; review: Review };

/** The problems, each with where it is and a switch for dealt with; the open ones can be copied as text. */
export function IssueRows({ rows: initial, text }: { rows: Row[]; text: string }) {
  const [rows, setRows] = useState(initial);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const toggle = (r: Row) =>
    start(async () => {
      const res = await setResolved({ placeId: r.placeId, item: r.review.item, resolved: !r.review.resolved });
      if ("ok" in res) setRows((rs) => rs.map((x) => (x === r ? { ...x, review: { ...x.review, resolved: !x.review.resolved } } : x)));
    });
  return (
    <div className="space-y-4">
      <button
        type="button"
        disabled={!text}
        onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}
        className="inline-flex items-center gap-2 rounded-xl bg-stone-800 px-4 py-2 text-sm font-extrabold text-white hover:bg-stone-700 disabled:opacity-40"
      >
        <ClipboardCopy className="size-4" aria-hidden /> {copied ? "コピーしました" : "未対応の問題を文章でコピー"}
      </button>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.placeId + r.review.item} className={`rounded-3xl p-4 ring-1 ${r.review.resolved ? "bg-stone-50 ring-stone-200" : "bg-white ring-rose-200"}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-stone-400">
                  {r.place}・{r.review.shown.where}（{r.review.shown.kind}）
                </p>
                <p className="jp mt-1 font-bold">{r.review.shown.text}</p>
                {r.review.shown.answer ? <p className="jp text-sm text-kappa-strong">→ {r.review.shown.answer}</p> : null}
                <p className={`mt-2 flex items-center gap-1 text-sm font-extrabold ${r.review.resolved ? "text-amber-700" : "text-rose-700"}`}>
                  <AlertTriangle className="size-4" aria-hidden />
                  {r.review.issues.map((i) => ISSUE_LABEL[i]).join("、") || "種類なし"}
                  {r.review.resolved ? "（対応済み）" : ""}
                </p>
                {r.review.comment ? <p className="mt-1 text-sm font-bold whitespace-pre-wrap text-stone-700">{r.review.comment}</p> : null}
              </div>
              <div className="flex shrink-0 gap-2">
                <Link href={`/admin/content/${r.placeId}${r.n ? `?n=${r.n}` : ""}`} className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-extrabold text-stone-600 hover:bg-stone-200">
                  <ExternalLink className="size-3" aria-hidden /> {r.n ? "Lesson を開く" : "Chapter を開く"}
                </Link>
                <button type="button" disabled={pending} onClick={() => toggle(r)} className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-extrabold text-stone-600 hover:bg-stone-200">
                  {r.review.resolved ? "未対応に戻す" : "対応済みにする"}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
