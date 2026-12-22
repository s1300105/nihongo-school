"use client";

import { useEffect, useRef } from "react";

const STOPS = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';

/**
 * What a dialog over the page does for the keyboard and a screen reader: the focus goes into it (on the dialog itself,
 * so it is told what opened), Tab stays inside, Escape closes it, and the focus then goes back to what opened it.
 * A button marked `data-first` takes the focus in place of the dialog (not autoFocus: it would be taken for the opener).
 * Give the ref to the dialog's element, with `role="dialog"`, `aria-modal` and `tabIndex={-1}`.
 */
export function useModal<E extends HTMLElement>(open: boolean, onClose: () => void) {
  const box = useRef<E>(null);
  const close = useRef(onClose);
  useEffect(() => void (close.current = onClose), [onClose]);
  useEffect(() => {
    const el = box.current;
    if (!open || !el) return;
    const opener = document.activeElement as HTMLElement | null;
    (el.querySelector<HTMLElement>("[data-first]") ?? el).focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        return close.current();
      }
      if (e.key === "Enter" && document.activeElement === el) e.stopPropagation(); // (not for the page behind)
      if (e.key !== "Tab") return;
      const stops = [...el.querySelectorAll<HTMLElement>(STOPS)].filter((x) => x.getClientRects().length);
      const first = stops[0];
      const last = stops[stops.length - 1];
      const at = document.activeElement;
      if (!first) e.preventDefault();
      else if (!el.contains(at)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey ? at === first || at === el : at === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    };
  }, [open]);
  return box;
}
