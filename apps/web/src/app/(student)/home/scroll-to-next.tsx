"use client";

import { useEffect } from "react";

/** On opening, bring the next lesson into view (finished units stay on the path above it). */
export function ScrollToNext() {
  useEffect(() => {
    const el = document.getElementById("next-lesson");
    if (el && el.getBoundingClientRect().top > window.innerHeight * 0.6) el.scrollIntoView({ block: "center" });
  }, []);
  return null;
}
