import type { Metadata } from "next";
import { SessionFromLink } from "@/components/session-from-link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nihongo School",
  description: "Learn Japanese in short, fun lessons with a friend who keeps you going.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SessionFromLink />
        {children}
      </body>
    </html>
  );
}
