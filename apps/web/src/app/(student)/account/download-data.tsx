"use client";

import { useState } from "react";
import { secondaryButtonClass } from "@/components/ui";
import { inNativeApp } from "@/lib/native";

const NAME = "nihongo-school-data.json";

/** Fetches the person's data and hands it over: a download, or on the iPhone app (where a page cannot download) its share sheet. */
export function DownloadData() {
  const [state, setState] = useState<"idle" | "making" | "failed">("idle");
  const get = async () => {
    setState("making");
    try {
      const res = await fetch("/api/account/export");
      if (!res.ok) throw new Error(String(res.status));
      const file = new File([await res.blob()], NAME, { type: "application/json" });
      if (inNativeApp() && navigator.canShare?.({ files: [file] })) {
        // (closing the sheet without choosing is not a failure)
        await navigator.share({ files: [file] }).catch((e: Error) => {
          if (e.name !== "AbortError") throw e;
        });
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = NAME;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <div>
      <button type="button" onClick={get} disabled={state === "making"} className={secondaryButtonClass}>
        {state === "making" ? "Getting your data…" : "Download my data"}
      </button>
      <p role="status" className="mt-2 text-xs text-rose-700">
        {state === "failed" ? "That did not work. Try again in a moment." : ""}
      </p>
    </div>
  );
}
