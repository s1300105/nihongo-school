"use client";

import Link from "next/link";
import { useOffline } from "next/offline";
import { useState } from "react";
import { btn } from "@/components/game/ui";
import { CHARACTERS } from "@/lib/mascot";

/** The screen when a page could not be shown (app/error.tsx and the like). `retry` asks the server for it again. */
export function Oops({ retry }: { retry: () => void }) {
  const offline = useOffline();
  const [trying, setTrying] = useState(false);
  const again = () => {
    if (offline) return retry(); // (reloading would leave for the browser's own page)
    // The whole page anew: it also brings the scripts of a newer version, when the ones here are gone.
    setTrying(true);
    window.location.reload();
  };
  return (
    <Notice failed title={offline ? "You're offline" : "Something went wrong"} text={offline ? "Connect to the internet, then try again." : "It's not you. Try again in a moment."}>
      <button type="button" onClick={again} disabled={trying} className={`${btn.green} w-full`}>
        {trying ? "Trying…" : "Try again"}
      </button>
    </Notice>
  );
}

/** Kappa with a line or two, and the way back to the town below what is given. `failed`: the page could not be shown
 * (tried again by itself when a lost connection is back, components/offline-bar.tsx). */
export function Notice({ title, text, failed, children }: { title: string; text: string; failed?: boolean; children?: React.ReactNode }) {
  return (
    <div role="alert" data-oops={failed} className="game mx-auto flex min-h-[70dvh] max-w-sm flex-col items-center justify-center gap-4 px-5 py-8 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- a still: nothing here may fail in its turn */}
      <img src={CHARACTERS.kappa.still} alt="" width={170} height={138} className="h-[138px] w-[170px] object-contain flat:h-20" />
      <div>
        <h1 className="text-2xl font-black">{title}</h1>
        <p className="mt-2 font-bold text-stone-500">{text}</p>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-3">
        {children}
        <Link href="/home" className={`${children ? btn.white : btn.green} w-full`}>
          Back to the town
        </Link>
      </div>
    </div>
  );
}
