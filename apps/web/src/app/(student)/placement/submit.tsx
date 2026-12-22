"use client";

import { useFormStatus } from "react-dom";

/** A form's button, which waits while the form is being sent. */
export function Submit({ children, className }: { children: React.ReactNode; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? "One moment…" : children}
    </button>
  );
}
