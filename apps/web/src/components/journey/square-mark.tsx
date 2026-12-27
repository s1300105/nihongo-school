import { Check, Lock, MoreHorizontal, Play } from "lucide-react";
import { BrushRing } from "./brush-ring";
import type { Stop } from "@/lib/journey";
import type { PlaceColor } from "./squares";

export type SquareState = Stop["state"];

/**
 * A square of the map (筆の丸, the user's choice of 2026-12-23): a round piece of washi with one stroke of the brush in
 * the place's colour, which goes further round with every lesson done and closes when the square is. One still locked has
 * a thin line alone. Fills its parent, which gives the size and says the state to a screen reader. With a `label` it is
 * the button into the next lesson: a mark to play, with the word in it.
 */
export function SquareMark({ state, color, done, of, label }: { state: SquareState; color: PlaceColor; done: number; of: number; label?: string }) {
  const waiting = state === "locked" || state === "soon";
  const Icon = state === "done" ? Check : state === "locked" ? Lock : state === "soon" ? MoreHorizontal : Play;
  const ink = waiting ? color.faint : color.main;
  return (
    <svg viewBox="0 0 48 48" className="size-full" aria-hidden>
      <circle cx="24" cy="24" r="24" fill="#fffaf0" />
      {/* The fibres of the paper. */}
      <path d="M8 15q8-3 13 1M27 9q5 4 12 3M10 33q7 4 13 0M29 38q6-4 11-2" stroke="#d9c59a" strokeOpacity="0.5" strokeWidth="0.7" fill="none" />
      {state === "done" ? null : <circle cx="24" cy="24" r="17.8" fill="none" stroke={waiting ? color.mid : "#e6dac0"} strokeWidth={waiting ? 1.8 : 2.6} />}
      {waiting ? null : <BrushRing ratio={state === "done" ? 1 : of ? done / of : 0} color={color.main} />}
      {label ? (
        <>
          <Play x={17.5} y={11.5} width={14} height={14} color={color.main} strokeWidth={3} fill={color.main} />
          <text x="24" y="32.6" textAnchor="middle" fontSize={label.length > 6 ? 5.9 : 7.4} fontWeight="900" fill={color.main}>
            {label}
          </text>
        </>
      ) : (
        <Icon
          x={state === "current" || state === "open" ? 14.8 : 15}
          y={state === "locked" ? 14.5 : 15}
          width={state === "current" || state === "open" ? 19 : 18}
          height={state === "current" || state === "open" ? 19 : 18}
          color={ink}
          strokeWidth={state === "done" ? 4 : 3}
          fill={state === "current" ? ink : "none"}
        />
      )}
    </svg>
  );
}
