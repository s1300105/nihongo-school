import type { Metadata, Viewport } from "next";
import { OfflineBar } from "@/components/offline-bar";
import { SessionFromLink } from "@/components/session-from-link";
import { splashImages } from "@/lib/splash";
import { APP_NAME, APP_TITLE } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: APP_TITLE,
  description: "Learn Japanese in short, fun lessons with a friend who keeps you going.",
  // Opened from the home screen on iPhone, the app runs full screen with its own name, and starts on the splash screen.
  // (iOS looks for its own older name of the tag before it takes the pictures; Next.js writes only the new one)
  appleWebApp: { title: APP_NAME, statusBarStyle: "default", startupImage: splashImages },
  other: { "apple-mobile-web-app-capable": "yes" },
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
