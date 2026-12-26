"use client";

import { useEffect } from "react";

/** Brings a part of the page into view as it opens (a # in the address is lost when a search sends you here). */
export function ScrollTo({ id }: { id: string }) {
  useEffect(() => {
    // (nothing returned: scrollIntoView gives a promise in newer browsers, which React would take for a clean-up)
    void document.getElementById(id)?.scrollIntoView();
  }, [id]);
  return null;
}
