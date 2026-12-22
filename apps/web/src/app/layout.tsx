import type { Metadata, Viewport } from "next";
import { OfflineBar } from "@/components/offline-bar";
import { SessionFromLink } from "@/components/session-from-link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nihongo School",
  description: "Learn Japanese in short, fun lessons with a friend who keeps you going.",
  // Opened from the home screen on iPhone, the app runs full screen with its own name.
  appleWebApp: { title: "Nihongo", statusBarStyle: "default" },
};

// viewportFit "cover" lets the pages reach under the iPhone's rounded corners and home bar;
// the bars that sit at the edge pad themselves with env(safe-area-inset-*).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f0e1",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SessionFromLink />
        {children}
        <OfflineBar />
      </body>
    </html>
  );
}
