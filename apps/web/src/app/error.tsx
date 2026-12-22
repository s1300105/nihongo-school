"use client";

import { Oops } from "@/components/oops";

/** Any page that failed, and is not caught nearer to it. */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return <Oops retry={retry} />;
}
