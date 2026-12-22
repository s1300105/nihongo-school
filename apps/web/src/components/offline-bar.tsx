"use client";

import { WifiOff } from "lucide-react";
import { useOffline } from "next/offline";

/** Over any page while there is no connection: what was tapped goes on once it is back (next.config.ts, useOffline). */
export function OfflineBar() {
  const offline = useOffline();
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
