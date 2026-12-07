import type { Metadata } from "next";
import { SessionFromLink } from "@/components/session-from-link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nihongo School",
  description: "Weekly Japanese sets: prepare, practise with AI, talk with a teacher, review.",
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
