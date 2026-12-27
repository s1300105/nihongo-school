import type { MetadataRoute } from "next";
import { APP_NAME, APP_TITLE } from "@/lib/brand";

// Lets students put the app on their home screen (iOS Safari: Share → Add to Home Screen).
// It opens full screen at the town map. The icon is the smiling kappa from nihongo-assets (public/animations/mascot/kappa-icon*.png, 1024 originals).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_TITLE,
    short_name: APP_NAME,
    description: "Learn Japanese in short, fun lessons with a friend who keeps you going.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4ecdb",
    theme_color: "#f7f0e1",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
