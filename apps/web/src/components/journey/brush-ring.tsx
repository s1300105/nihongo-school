import { brushStroke } from "./brush";

/** How far the brush goes round when all is done (degrees): a circle of one stroke never quite closes. */
export const FULL = 342;

/** The brush's stroke round a circle, `ratio` (0 to 1) of the way, in the 48 units of the squares' picture. */
export function BrushRing({ ratio, color, paper = "#fffaf0" }: { ratio: number; color: string; paper?: string }) {
  // (a touch of ink from the start)
  const { ink, dry } = brushStroke(Math.max(10, FULL * Math.min(1, ratio)));
  return (
    <>
      <path d={ink} fill={color} />
      {dry ? <path d={dry} fill="none" stroke={paper} strokeWidth="0.7" strokeLinecap="round" /> : null}
    </>
  );
}
