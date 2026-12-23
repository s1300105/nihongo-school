"use client";

import { Info } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

const OPEN = "pop-open";

/**
 * A button that opens a small panel under it. The panel closes on Escape, on a click outside, or when another
 * one opens. `side` says where the panel sits against the box; `triggerStyle` can move the button alone (the
 * panel stays put against the box).
 */
export function Pop({
  trigger,
  label,
  children,
  side = "center",
  className = "",
  panelClass = "w-80",
  triggerStyle,
  buttonClass = "rounded-full",
}: {
  trigger: React.ReactNode;
  label: string;
  children: React.ReactNode;
  side?: "center" | "start" | "end";
  className?: string;
  panelClass?: string;
  triggerStyle?: React.CSSProperties;
  buttonClass?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const other = (e: Event) => (e as CustomEvent<string>).detail !== id && setOpen(false);
    window.addEventListener(OPEN, other);
    return () => window.removeEventListener(OPEN, other);
  }, [id]);
  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new CustomEvent(OPEN, { detail: id }));
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open, id]);

  // A panel that would reach over the edge of the screen is moved back in.
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    const r = el.getBoundingClientRect();
    const by = Math.min(0, document.documentElement.clientWidth - 16 - r.right) || Math.max(0, 16 - r.left);
    if (!by) return;
    // (a panel held by its right edge moves with the margin on that side)
    el.style.marginLeft = `${by}px`;
    el.style.marginRight = `${-by}px`;
  }, [open]);

  const place = side === "center" ? "left-1/2 -translate-x-1/2" : side === "start" ? "left-0" : "right-0";
  return (
    <div ref={box} className={`relative ${open ? "z-30" : ""} ${className}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={label} style={triggerStyle} className={`block ${buttonClass} focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30`}>
        {trigger}
      </button>
      {open ? (
        <div ref={panel} role="dialog" aria-label={label} className={`absolute top-full z-30 mt-3 max-w-[calc(100vw-2rem)] ${place} ${panelClass}`}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** A small ⓘ that opens a note: for the how and why a page does not need to show all the time. */
export function InfoPop({ label, children, side = "start" }: { label: string; children: React.ReactNode; side?: "center" | "start" | "end" }) {
  return (
    <Pop
      label={label}
      side={side}
      className="inline-block align-middle"
      panelClass="w-80"
      trigger={<Info className="size-4 text-stone-400 transition hover:text-stone-700" aria-hidden />}
    >
      <div className="rounded-2xl bg-white p-4 text-left text-sm font-normal text-stone-700 shadow-[var(--shadow-lift)] ring-1 ring-stone-200/80">{children}</div>
    </Pop>
  );
}
