/**
 * The result on the screen at the end of a lesson, a review or a talk, kept for as long as it is shown. Saving refreshes
 * the page, and when a new version of the app has gone out since the page was opened, that refresh loads the page anew
 * (as does the student's own reload, or a phone that took the page back): the lesson would begin again from its first
 * question. The result is shown again instead, and leads on to the map (the user, 2026-12-27).
 * In this tab only (sessionStorage), and for the same address only.
 */
import type { Reward } from "@/lib/game";

export type Ending = {
  reward: Reward;
  accuracy: number | null;
  seconds: number | null;
  title: string;
  exitHref: string;
  more?: { href: string; label: string };
};

export const ENDED_KEY = "nihongo:ended";
/** (left behind when the page loaded anew had nothing more to play, and so never showed it) */
const KEPT_FOR = 60 * 60 * 1000;

export const keepEnding = (page: string, ending: Ending, now: number): string => JSON.stringify({ page, at: now, ending });

/** The result kept for this page, or null. */
export function endingOf(raw: string | null, page: string, now: number): Ending | null {
  if (!raw) return null;
  try {
    const k = JSON.parse(raw) as { page?: unknown; at?: unknown; ending?: Partial<Ending> } | null;
    if (!k || k.page !== page || typeof k.at !== "number" || now - k.at > KEPT_FOR) return null;
    return k.ending?.reward && typeof k.ending.exitHref === "string" ? (k.ending as Ending) : null;
  } catch {
    return null;
  }
}
