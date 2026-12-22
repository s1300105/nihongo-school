import "server-only";
import { cache } from "react";
import type { Session } from "@/lib/auth";
import { type Game, NO_GAME, weekStrip } from "@/lib/game";
import { must } from "./rows";

/** The student's game numbers and the last seven days, once per request. */
export const loadGame = cache(async (s: Session) => {
  const [{ data: game }, { data: week }] = await Promise.all([must(s.supabase.rpc("my_game")), must(s.supabase.rpc("my_week_xp"))]);
  const g = ((game as Game[] | null)?.[0] ?? NO_GAME) as Game;
  return { g, week: weekStrip((week ?? []) as { day: string; xp: number }[]) };
});
