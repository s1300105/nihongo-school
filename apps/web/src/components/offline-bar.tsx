"use client";

import { WifiOff } from "lucide-react";
import { useOffline } from "next/offline";
import { useEffect, useRef } from "react";

/** How long after the connection is back a page may still be only its outline (or an error), before it is asked for anew. */
const STUCK_AFTER = 5000;

/** Over any page while there is no connection: what was tapped goes on once it is back (next.config.ts, useOffline). */
export function OfflineBar() {
  const offline = useOffline();
  const was = useRef(false);
  // A page opened as the connection went may miss one of its scripts for good: the browser does not ask for it again,
  // and the page stays an outline or says that something went wrong (review-41). It is loaded anew then.
  useEffect(() => {
    if (offline) was.current = true;
    if (offline || !was.current) return;
    was.current = false;
    const t = setTimeout(() => {
      if (document.querySelector("[data-loading], [data-oops]")) window.location.reload();
    }, STUCK_AFTER);
    return () => clearTimeout(t);
  }, [offline]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[110] flex justify-center">
      {offline ? (
        <p className="game flex items-center gap-2 rounded-full bg-stone-900/90 px-4 py-2 text-sm font-extrabold text-white shadow-lg">
          <WifiOff className="size-4 shrink-0" strokeWidth={3} aria-hidden />
          You&apos;re offline. Waiting…
        </p>
      ) : null}
    </div>
  );
}
