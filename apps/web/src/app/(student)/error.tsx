"use client";

import { Oops } from "@/components/oops";

/** A student page that failed: the menus stay around it. */
export default function StudentError({ retry }: { error: unknown; retry: () => void }) {
  return <Oops retry={retry} />;
}
