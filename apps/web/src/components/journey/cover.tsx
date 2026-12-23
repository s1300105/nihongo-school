import { CHARACTERS } from "@/lib/mascot";
import { BrushRing } from "./brush-ring";
import { setColor } from "./squares";
import { WASHI_QUIET } from "./washi";

/**
 * What lies over the map until the town is drawn as it stays: a sheet of washi, the kappa on its way, and the brush
 * going round as the town comes in (`ratio`, 0 to 1). The home's outline (loading.tsx) shows the same sheet, so the two
 * are one to the eye. It only moves by CSS transforms, which go on while the page is busy making the map. `alone`: no
 * kappa, while somebody else is speaking on the map.
 */
export function MapCover({ ratio = 0, open = false, alone = false }: { ratio?: number; open?: boolean; alone?: boolean }) {
  return (
    <div
      aria-hidden
      data-cover={open ? "open" : "shut"}
      className={`absolute inset-0 bg-[#f4ecdb] transition-[opacity,visibility] duration-500 ${open ? "pointer-events-none invisible opacity-0" : ""}`}
    >
      {/* (over the middle: the button to start is below it) */}
      <div className="absolute inset-x-0 top-[38%] flex -translate-y-1/2 flex-col items-center gap-2 flat:top-1/2">
        <div className="relative size-36 flat:size-28">
          <svg viewBox="0 0 48 48" className="absolute inset-0 size-full">
            <circle cx="24" cy="24" r="24" fill="#fffaf0" />
            <circle cx="24" cy="24" r="17.8" fill="none" stroke="#e6dac0" strokeWidth="2.6" />
            <BrushRing ratio={ratio} color={setColor().main} />
          </svg>
          {alone ? null : (
            // eslint-disable-next-line @next/next/no-img-element -- a small still, the one the card below shows too
            <img
              src={CHARACTERS.kappa.still}
              alt=""
              draggable={false}
              className={`absolute inset-x-[21%] top-[26%] w-[58%] origin-bottom ${open ? "" : "motion-safe:animate-waddle"}`}
            />
          )}
        </div>
        <p className={`text-sm font-extrabold ${WASHI_QUIET}`}>Loading the map…</p>
      </div>
    </div>
  );
}
