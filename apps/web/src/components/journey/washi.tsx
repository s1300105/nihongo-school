import { SquareMark } from "./square-mark";
import { placeColor } from "./squares";

/** A card of washi over the map: the paper of the squares, with its shadow (the place and the size are the caller's). */
export const WASHI = "rounded-[1.75rem] bg-[#fffaf0] text-[#3d3222] shadow-[0_6px_14px_rgba(20,12,4,0.45)]";
/** The quieter ink on washi. */
export const WASHI_QUIET = "text-[#75654a]";

/** The way on, on a card of washi: the word, and a closed stroke of the brush with a mark to play. */
export function BrushNext({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex shrink-0 items-center gap-1.5 self-end rounded-full pl-3 text-[17px] font-black text-[#3f5a3a] transition hover:-translate-y-0.5 active:translate-y-0.5"
      autoFocus
    >
      {label}
      <span className="size-13 shrink-0">
        <SquareMark state="current" color={placeColor()} done={1} of={1} />
      </span>
    </button>
  );
}
