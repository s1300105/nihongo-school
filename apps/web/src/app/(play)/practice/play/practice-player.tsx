"use client";

import { useRef } from "react";
import { Player } from "@/components/play/player";
import type { Reward } from "@/lib/game";
import type { Exercise } from "@/lib/lesson/build";

/** Plays the practice; each first try schedules its card (right: Good, wrong: Again). XP waits for those to land. */
export function PracticePlayer({ exercises, cardOf, finish }: { exercises: Exercise[]; cardOf: string[]; finish: () => Promise<Reward | { error: string }> }) {
  const pending = useRef<Promise<unknown>[]>([]);
  return (
    <Player
      exercises={exercises}
      exitHref="/practice"
      title="Practice complete!"
      finish={async () => {
        await Promise.allSettled(pending.current);
        return finish();
      }}
      onGraded={(i, right) => {
        const cardId = cardOf[i];
        if (!cardId) return;
        pending.current.push(
          fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cardId, grade: right ? 3 : 1 }) }),
        );
      }}
    />
  );
}
