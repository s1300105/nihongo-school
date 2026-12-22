"use client";

import { useEffect } from "react";

const PLAYS = /^\/(place|call|meet|gate|quiz)(\/|$)|^\/practice\/(review|speed)$/;

/**
 * Opens the connection to the recordings as soon as a link to a lesson (or practice, a call…) is pressed, so that the
 * first question's sound does not wait for it. The browser drops a connection left unused for some seconds, so it is
 * made on the press, and again on the next one.
 */
export function WarmSpeech() {
  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!base) return;
    const onPress = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!a || a.origin !== window.location.origin || !PLAYS.test(a.pathname)) return;
      const link = document.createElement("link");
      link.rel = "preconnect";
      link.href = new URL(base).origin;
      document.head.append(link);
      setTimeout(() => link.remove(), 5000);
    };
    // (a finger goes down a moment before the click; Enter on a link only clicks)
    document.addEventListener("pointerdown", onPress, true);
    document.addEventListener("click", onPress, true);
    return () => {
      document.removeEventListener("pointerdown", onPress, true);
      document.removeEventListener("click", onPress, true);
    };
  }, []);
  return null;
}
