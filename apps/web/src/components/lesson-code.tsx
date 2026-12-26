"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** The short name of where this is (lib/lesson/code.ts), for admins: a tap copies it. */
export function LessonCode({ code, className = "" }: { code: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    void navigator.clipboard?.writeText(code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {}, // (not allowed here: the code can still be read)
    );
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`${code} をコピー`}
      className={`inline-flex items-center gap-1 rounded-md bg-stone-800/80 px-1.5 py-0.5 font-mono text-[11px] leading-4 font-bold text-white hover:bg-stone-800 ${className}`}
    >
      {code}
      {copied ? <Check className="size-3" strokeWidth={3} aria-hidden /> : <Copy className="size-3" aria-hidden />}
      <span role="status" className="sr-only">{copied ? "コピーしました" : ""}</span>
    </button>
  );
}

/** The same at the top of a full screen (a lesson, a call), clear of its buttons; nothing for a student,
 * who has no code (lib/server/admin-code.ts). */
export const ScreenCode = ({ code }: { code: string | null }) => code && <LessonCode code={code} className="absolute top-0.5 left-1/2 z-20 -translate-x-1/2 flat:left-20 flat:translate-x-0" />;
