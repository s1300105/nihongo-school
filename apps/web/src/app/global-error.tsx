"use client";

import { Oops } from "@/components/oops";
import "./globals.css";

/** The root layout itself failed: this takes its place. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>Nihongo School</title>
        <Oops retry={retry} />
      </body>
    </html>
  );
}
