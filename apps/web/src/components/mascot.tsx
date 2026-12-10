/* eslint-disable @next/next/no-img-element -- small local art, swapped by hand; no image pipeline needed */
import { type Pose, MASCOT_NAME, mascotSrc } from "@/lib/mascot";

/** The mascot in a pose, drawn square. */
export function Mascot({ pose = "happy", size = 96, className = "", float = false }: { pose?: Pose; size?: number; className?: string; float?: boolean }) {
  return (
    <img
      src={mascotSrc(pose)}
      alt={MASCOT_NAME}
      width={size}
      height={size}
      draggable={false}
      className={`select-none ${float ? "animate-float" : ""} ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/** The mascot saying something, in a speech bubble beside it. */
export function MascotSays({ pose = "happy", size = 72, children, className = "" }: { pose?: Pose; size?: number; children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex items-end gap-3 ${className}`}>
      <Mascot pose={pose} size={size} className="shrink-0" />
      <div className="relative mb-3 rounded-2xl border-2 border-stone-200 bg-white px-4 py-3 text-[15px] font-semibold text-stone-800">
        <span aria-hidden className="absolute -left-[9px] bottom-4 size-4 rotate-45 border-b-2 border-l-2 border-stone-200 bg-white" />
        {children}
      </div>
    </div>
  );
}
